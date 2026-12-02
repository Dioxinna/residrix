/**
 * Qué pendientes de la bandeja son de un despacho.
 *
 * Los mensajes sin vincular no pertenecen todavía a ninguna firma, así que
 * RLS no los deja ver y hay que leerlos con rol de servicio. Eso obliga a
 * filtrar en código: con un único número de WhatsApp y un único buzón para
 * todos los despachos, una bandeja común enseñaría a cada uno los avisos de
 * los vecinos de los demás.
 *
 * Vive aquí, y no en la página de Entrada, porque el contador del menú
 * necesita exactamente el mismo criterio. Dos copias de esta regla serían
 * dos sitios donde abrir la fuga.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { normalizePhone } from '../whatsapp/client'

type Service = SupabaseClient<Database>

/**
 * Identificadores —teléfonos y correos— que este despacho tiene fichados.
 *
 * Cuatro fuentes, y las cuatro hacen falta: los vecinos de sus comunidades,
 * los inquilinos de sus contratos —por teléfono y por correo—, los
 * propietarios y las invitaciones que haya mandado. Un piso que gestiona en
 * alquiler fuera de sus comunidades no tiene vecinos fichados, así que
 * mirando solo la primera, su inquilino sería invisible.
 */
export async function identifiersOfFirm(
  service: Service,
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

export interface PendingMessage {
  id: string
  source: string
  from_identifier: string
  body: string | null
  received_at: string
  is_incidence: boolean | null
  triage_reason: string | null
  media_paths: string[] | null
}

/** Los pendientes que este despacho puede ver, ya filtrados. */
export async function pendingForFirm(
  service: Service,
  firmId: string,
  communityIds: string[],
): Promise<PendingMessage[]> {
  const conocidos = await identifiersOfFirm(service, firmId, communityIds)

  const { data } = await service
    .from('intake_messages')
    .select('id, source, from_identifier, body, received_at, is_incidence, triage_reason, media_paths')
    .eq('status', 'pending')
    .order('received_at', { ascending: false })
    .limit(200)

  return (data ?? []).filter((m) => conocidos.has(m.from_identifier))
}
