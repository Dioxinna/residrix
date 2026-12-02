import { redirect } from 'next/navigation'
import { Inbox } from 'lucide-react'
import { createSupabaseServerClient, createSupabaseServiceClient } from '@/lib/supabase/server'
import { firmHasFeature } from '@/lib/auth/feature-gate'
import { FeatureLock } from '@/components/feature-gate/FeatureLock'
import { signIntakeMedia } from '@/lib/intake/media'
import { normalizePhone } from '@/lib/whatsapp/client'
import { PendingList, type PendingRow } from './_components/PendingList'
import { JoinCodesCard } from '@/components/intake/JoinCodesCard'

export const metadata = { title: 'Entrada · Residrix' }

export default async function EntradaPage() {
  const allowed = await firmHasFeature('intake')
  if (!allowed) {
    return (
      <FeatureLock
        feature="intake"
        description="Recibe incidencias por WhatsApp y correo, y vincula cada remitente con su comunidad una sola vez."
      />
    )
  }

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, firm_id')
    .eq('id', user.id)
    .single()
  if (!profile?.firm_id || profile.role !== 'admin') {
    return (
      <div className="px-6 py-10">
        <p className="text-ink-soft text-sm">Solo administradores pueden ver esta página.</p>
      </div>
    )
  }

  // RLS ya limita estas a las comunidades de su firma.
  const { data: communities } = await supabase
    .from('communities')
    .select('id, name, join_code')
    .order('name')

  const comunidades = communities ?? []

  // Los mensajes sin vincular no pertenecen todavía a ninguna firma, así que
  // RLS no los deja ver y hay que leerlos con rol de servicio. Eso obliga a
  // filtrar aquí: con un único número de WhatsApp para todos los despachos,
  // una bandeja común enseñaría a cada uno los avisos de los vecinos de los
  // demás. Solo se muestra lo que viene de un teléfono que consta en una
  // cuenta de sus comunidades.
  const service = createSupabaseServiceClient()
  const conocidos = await identifiersOfFirm(service, profile.firm_id, comunidades.map((c) => c.id))

  const { data: pendientes } = await service
    .from('intake_messages')
    .select('id, source, from_identifier, body, received_at, is_incidence, triage_reason, media_paths')
    .eq('status', 'pending')
    .order('received_at', { ascending: false })
    .limit(200)

  const mios = (pendientes ?? []).filter((m) => conocidos.has(m.from_identifier))

  // Las fotos se firman aquí, con rol de servicio: un mensaje sin vincular
  // no lo ve ninguna policy, así que el cliente no podría firmarlas.
  const filas: PendingRow[] = await Promise.all(
    mios.map(async (m) => ({
      ...m,
      photos: await signIntakeMedia(m.media_paths ?? [], service),
    })),
  )
  const remitentes = new Set(filas.map((f) => f.from_identifier)).size

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-9 h-9 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
          <Inbox size={18} className="text-brand" strokeWidth={1.75} />
        </div>
        <h1 className="text-2xl font-semibold text-ink">Entrada</h1>
      </div>
      <p className="text-sm text-ink-soft mb-8">
        Casi todo entra solo: si el teléfono consta en la ficha de un vecino, o si quien
        escribe manda el código de su comunidad, el aviso se registra sin pasar por aquí.
        Lo que queda en esta lista es lo que no se ha podido atribuir con certeza.
        {filas.length > 0 && (
          <span className="text-brand-soft">
            {' '}· {filas.length} mensaje{filas.length === 1 ? '' : 's'} de {remitentes} remitente
            {remitentes === 1 ? '' : 's'}
          </span>
        )}
      </p>

      <JoinCodesCard communities={comunidades} />

      <PendingList rows={filas} communities={comunidades} />
    </div>
  )
}

/**
 * Identificadores —teléfonos y correos— que este despacho tiene fichados.
 * Es el criterio con el que se decide qué pendientes puede ver: sin esto,
 * con un número y un buzón compartidos entre todos los despachos, vería
 * los de los demás.
 *
 * Cuatro fuentes, y las cuatro hacen falta: los vecinos de sus
 * comunidades, los inquilinos de sus contratos —por teléfono y por
 * correo— y las invitaciones que haya mandado. Un piso que gestiona en
 * alquiler fuera de sus comunidades no tiene vecinos fichados, así que
 * mirando solo la primera, su inquilino sería invisible.
 */
async function identifiersOfFirm(
  service: ReturnType<typeof createSupabaseServiceClient>,
  firmId: string,
  communityIds: string[],
): Promise<Set<string>> {
  const sinComunidades = communityIds.length === 0

  const [perfiles, contratos, invitaciones, propietarios] = await Promise.all([
    sinComunidades
      ? Promise.resolve({ data: [] as { phone: string | null }[] })
      : service.from('profiles').select('phone').in('community_id', communityIds).not('phone', 'is', null),
    service.from('leases').select('tenant_phone, tenant_email').eq('firm_id', firmId),
    sinComunidades
      ? Promise.resolve({ data: [] as { email: string | null }[] })
      : service.from('invitations').select('email').in('community_id', communityIds).not('email', 'is', null),
    service.from('owners').select('phone, email').eq('firm_id', firmId),
  ])

  const salida = new Set<string>()

  for (const telefono of [
    ...(perfiles.data ?? []).map((p) => p.phone),
    ...(contratos.data ?? []).map((l) => l.tenant_phone),
    ...(propietarios.data ?? []).map((o) => o.phone),
  ]) {
    const normalizado = normalizePhone(telefono ?? '')
    if (normalizado) salida.add(normalizado)
  }

  for (const correo of [
    ...(contratos.data ?? []).map((l) => l.tenant_email),
    ...(invitaciones.data ?? []).map((i) => i.email),
    ...(propietarios.data ?? []).map((o) => o.email),
  ]) {
    const limpio = (correo ?? '').trim().toLowerCase()
    if (limpio) salida.add(limpio)
  }

  return salida
}
