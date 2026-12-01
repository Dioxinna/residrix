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
  const normalizado = source === 'whatsapp' ? normalizePhone(identifier) : identifier.toLowerCase()

  const { data: canal, error: canalError } = await service
    .from('contact_channels')
    .upsert(
      {
        firm_id: profile.firm_id,
        kind: source,
        identifier: normalizado,
        community_id: community.id,
        display_name: body.displayName ?? null,
        created_by: user.id,
      },
      { onConflict: 'kind,identifier' },
    )
    .select('id, firm_id, community_id, profile_id, display_name')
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
