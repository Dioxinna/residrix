import { createSupabaseServerClient, createSupabaseServiceClient } from '@/lib/supabase/server'
import { processPendingFor, type Channel } from '@/lib/intake/process'
import { normalizePhone } from '@/lib/whatsapp/client'

export const runtime = 'nodejs'

interface Body {
  action?: 'link' | 'discard'
  source?: string
  identifier?: string
  communityId?: string
  displayName?: string
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, firm_id')
    .eq('id', user.id)
    .single()
  if (!profile || profile.role !== 'admin' || !profile.firm_id) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  let body: Body
  try {
    body = (await request.json()) as Body
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const source = body.source
  const identifier = body.identifier?.trim()
  if (!identifier || (source !== 'whatsapp' && source !== 'email')) {
    return Response.json({ error: 'source e identifier son obligatorios' }, { status: 400 })
  }

  const service = createSupabaseServiceClient()

  // El identificador llega del cliente y los pendientes se leen con rol de
  // servicio, así que aquí hay que comprobar que ese remitente es suyo.
  // Sin esto, con un único número de WhatsApp para todos los despachos,
  // cualquier administrador podría quedarse —o descartar— los avisos de
  // los vecinos de otro.
  const normalizadoPrevio =
    source === 'whatsapp' ? normalizePhone(identifier) : identifier.toLowerCase()
  const suyo = await identifierBelongsToFirm(service, profile.firm_id, normalizadoPrevio)

  if (body.action === 'discard' && !suyo) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  if (body.action === 'discard') {
    const { error } = await service
      .from('intake_messages')
      .update({ status: 'discarded' })
      .eq('from_identifier', identifier)
      .eq('source', source)
      .eq('status', 'pending')
    if (error) return Response.json({ error: 'No se pudo descartar' }, { status: 500 })
    return Response.json({ ok: true })
  }

  if (!body.communityId) {
    return Response.json({ error: 'communityId es obligatorio' }, { status: 400 })
  }

  // Que la comunidad sea de su firma lo comprobamos aquí, no en RLS: el
  // resto de la operación corre con rol de servicio.
  const { data: community } = await service
    .from('communities')
    .select('id, firm_id')
    .eq('id', body.communityId)
    .single()
  if (!community || community.firm_id !== profile.firm_id) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  // El identificador se guarda igual que llega por el webhook, para que las
  // dos formas del mismo teléfono no abran dos canales distintos.
  const normalizado = normalizadoPrevio

  // Vincular a mano un número que no es suyo solo se permite si no lo
  // tiene ya otro despacho. Si lo tiene, que lo resuelva el vecino con el
  // código de su comunidad.
  if (!suyo) {
    const { data: ajeno } = await service
      .from('contact_channels')
      .select('id')
      .eq('kind', source)
      .eq('identifier', normalizado)
      .neq('firm_id', profile.firm_id)
      .limit(1)

    if (ajeno && ajeno.length > 0) {
      return Response.json(
        { error: 'Ese contacto ya está vinculado a otro despacho' },
        { status: 409 },
      )
    }
  }

  // Si quien escribe ya tiene cuenta en esa comunidad, el canal se ata a
  // ella: así la incidencia nace con `reported_by` y el vecino la ve en su
  // app, y los avisos le llegan por push en vez de gastar cuota de Meta.
  const profileId =
    source === 'whatsapp' ? await findProfileByPhone(service, community.id, normalizado) : null

  const { data: canal, error: canalError } = await service
    .from('contact_channels')
    .upsert(
      {
        firm_id: profile.firm_id,
        kind: source,
        identifier: normalizado,
        community_id: community.id,
        profile_id: profileId,
        display_name: body.displayName ?? null,
        created_by: user.id,
      },
      // Por comunidad, no global: vincular aquí no puede tocar el vínculo
      // que ese mismo número tenga con otro despacho. Las cuatro columnas
      // son las del índice único de la 025; con menos, Postgres rechaza el
      // ON CONFLICT entero.
      { onConflict: 'kind,identifier,community_id,property_id' },
    )
    .select('id, kind, firm_id, community_id, property_id, profile_id, display_name')
    .single()

  if (canalError || !canal) {
    console.error('[intake/link] no se pudo crear el canal:', canalError?.message)
    return Response.json({ error: 'No se pudo vincular' }, { status: 500 })
  }

  const { procesados, fallidos, descartados } = await processPendingFor(
    normalizado,
    source,
    canal as Channel,
    service,
  )

  return Response.json({ ok: true, procesados, fallidos, descartados })
}

/**
 * Busca al vecino por su teléfono dentro de la comunidad. Se compara
 * normalizado porque en `profiles.phone` cada uno lo ha escrito a su
 * manera: con prefijo, sin él, con espacios o con guiones.
 *
 * Solo vale si hay exactamente uno. Dos cuentas con el mismo teléfono —una
 * pareja que comparte móvil— es ambiguo, y preferimos no atarlo a nadie
 * antes que atarlo a quien no es.
 */
async function findProfileByPhone(
  service: ReturnType<typeof createSupabaseServiceClient>,
  communityId: string,
  identifier: string,
): Promise<string | null> {
  const { data } = await service
    .from('profiles')
    .select('id, phone')
    .eq('community_id', communityId)
    .not('phone', 'is', null)

  const coinciden = (data ?? []).filter((p) => normalizePhone(p.phone ?? '') === identifier)
  return coinciden.length === 1 ? coinciden[0].id : null
}

/**
 * Si ese identificador consta en alguna ficha suya. Mismo criterio que
 * usa la bandeja para decidir qué enseñarle, para que lo que ve y lo que
 * puede tocar sean la misma cosa.
 *
 * Teléfonos y correos, porque desde que hay correo entrante un remitente
 * pendiente puede ser cualquiera de los dos.
 */
async function identifierBelongsToFirm(
  service: ReturnType<typeof createSupabaseServiceClient>,
  firmId: string,
  identifier: string,
): Promise<boolean> {
  const { data: comunidades } = await service
    .from('communities')
    .select('id')
    .eq('firm_id', firmId)

  const ids = (comunidades ?? []).map((c) => c.id)
  const sinComunidades = ids.length === 0

  const [perfiles, contratos, invitaciones, propietarios] = await Promise.all([
    sinComunidades
      ? Promise.resolve({ data: [] as { phone: string | null }[] })
      : service.from('profiles').select('phone').in('community_id', ids).not('phone', 'is', null),
    service.from('leases').select('tenant_phone, tenant_email').eq('firm_id', firmId),
    sinComunidades
      ? Promise.resolve({ data: [] as { email: string | null }[] })
      : service.from('invitations').select('email').in('community_id', ids).not('email', 'is', null),
    service.from('owners').select('phone, email').eq('firm_id', firmId),
  ])

  const telefonos = [
    ...(perfiles.data ?? []).map((p) => p.phone),
    ...(contratos.data ?? []).map((l) => l.tenant_phone),
    ...(propietarios.data ?? []).map((o) => o.phone),
  ]
  if (telefonos.some((t) => normalizePhone(t ?? '') === identifier)) return true

  const correos = [
    ...(contratos.data ?? []).map((l) => l.tenant_email),
    ...(invitaciones.data ?? []).map((i) => i.email),
    ...(propietarios.data ?? []).map((o) => o.email),
  ]
  return correos.some((c) => (c ?? '').trim().toLowerCase() === identifier)
}
