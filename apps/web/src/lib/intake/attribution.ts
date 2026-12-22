import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { normalizePhone } from '@/lib/whatsapp/client'
import type { ChannelOption } from './process'

type Service = SupabaseClient<Database>

/**
 * De quién es un mensaje que llega de un teléfono desconocido.
 *
 * Con un único número de WhatsApp para todos los despachos, el mensaje no
 * trae nada que lo diga: el remitente es, literalmente, de nadie. Y una
 * bandeja común donde cada despacho ve lo que llega de los vecinos de los
 * demás no es una opción.
 *
 * Dos mecanismos, en este orden: el teléfono, que resuelve a quien ya usa
 * la app sin que tenga que hacer nada, y el código de comunidad para el
 * resto.
 */

/** Seis caracteres hexadecimales, como los genera la migración 023. */
const CODIGO = /^[0-9A-F]{6}$/

/**
 * Saca un código de comunidad del cuerpo de un mensaje. Acepta que venga
 * suelto o precedido de una palabra («alta 4F2A1C»), con minúsculas o con
 * espacios de más, porque nadie copia un código con cuidado.
 *
 * Devuelve null si el mensaje es otra cosa: no vale ponerse a buscar
 * códigos dentro de la descripción de una avería.
 */
export function extractJoinCode(body: string | null | undefined): string | null {
  const limpio = (body ?? '').trim().toUpperCase()
  if (!limpio) return null

  const palabras = limpio.split(/\s+/)
  if (palabras.length > 2) return null

  const candidato = palabras[palabras.length - 1].replace(/[^0-9A-F]/g, '')
  return CODIGO.test(candidato) ? candidato : null
}

/**
 * Busca el teléfono en TODO el producto, no en una firma concreta: en este
 * punto no sabemos cuál es, que es justo el problema.
 *
 * Solo vale si aparece en una única cuenta. Dos personas con el mismo
 * teléfono —una pareja que comparte móvil, o un dato copiado mal— es
 * ambiguo, y antes que atribuirlo a quien no es, se le pide el código.
 */
export async function findChannelByPhone(
  identifier: string,
  supabase: Service,
): Promise<{ communityId: string; firmId: string; profileId: string } | null> {
  const { data } = await supabase
    .from('profiles')
    .select('id, phone, community_id, communities(firm_id)')
    .not('phone', 'is', null)
    .not('community_id', 'is', null)

  const coinciden = (data ?? []).filter((p) => normalizePhone(p.phone ?? '') === identifier)
  if (coinciden.length !== 1) return null

  const p = coinciden[0]
  const firmId = (p.communities as { firm_id: string } | null)?.firm_id
  if (!p.community_id || !firmId) return null

  return { communityId: p.community_id, firmId, profileId: p.id }
}

/**
 * El mismo criterio, pero buscando entre los inquilinos con contrato
 * vigente. Va después del de `profiles` porque quien tiene cuenta en la
 * app es un dato más fiable que un teléfono tecleado en un contrato.
 *
 * Devuelve también la vivienda: lo que ese número escriba nacerá como
 * incidencia de alquiler, no de la comunidad.
 */
export async function findLeaseByPhone(
  identifier: string,
  supabase: Service,
): Promise<{ communityId: string | null; firmId: string; propertyId: string } | null> {
  const { data } = await supabase
    .from('leases')
    .select('id, tenant_phone, firm_id, property_id, properties(community_id)')
    .eq('status', 'active')
    .not('tenant_phone', 'is', null)

  const coinciden = (data ?? []).filter(
    (l) => normalizePhone(l.tenant_phone ?? '') === identifier,
  )
  if (coinciden.length !== 1) return null

  const l = coinciden[0]
  // Puede no tener comunidad: un piso que gestionamos en alquiler en un
  // edificio que lleva otro administrador. El despacho basta para saber de
  // quién es la incidencia.
  const communityId = (l.properties as { community_id: string | null } | null)?.community_id ?? null

  return { communityId, firmId: l.firm_id, propertyId: l.property_id }
}

/**
 * A quién pertenece una dirección de correo. No hay `profiles.email` —la
 * cuenta vive en auth—, así que se mira donde el despacho sí ha escrito
 * direcciones a mano: invitaciones, contratos y propietarios.
 *
 * Solo vale si aparece en un sitio. Una dirección en dos comunidades es
 * ambigua y se resuelve con el código, como el teléfono.
 */
export async function findDestinationByEmail(
  email: string,
  supabase: Service,
): Promise<CodeDestination | null> {
  const correo = email.trim().toLowerCase()

  const [invitaciones, contratos] = await Promise.all([
    supabase
      .from('invitations')
      .select('email, community_id, communities(name, firm_id)')
      .ilike('email', correo),
    supabase
      .from('leases')
      .select('tenant_email, firm_id, property_id, properties(unit_number, community_id, communities(name))')
      .eq('status', 'active')
      .ilike('tenant_email', correo),
  ])

  const inv = invitaciones.data ?? []
  const con = contratos.data ?? []
  if (inv.length + con.length !== 1) return null

  if (inv.length === 1) {
    const i = inv[0]
    const c = i.communities as { name: string; firm_id: string } | null
    if (!i.community_id || !c) return null
    return { communityId: i.community_id, propertyId: null, firmId: c.firm_id, name: c.name }
  }

  const l = con[0]
  const prop = l.properties as
    | { unit_number: string; community_id: string | null; communities: { name: string } | null }
    | null
  if (!prop) return null

  return {
    communityId: prop.community_id,
    propertyId: l.property_id,
    firmId: l.firm_id,
    name: prop.communities?.name
      ? `${prop.unit_number} · ${prop.communities.name}`
      : prop.unit_number,
  }
}

export interface CodeDestination {
  communityId: string | null
  propertyId: string | null
  firmId: string
  /** Cómo se le nombra al remitente en el acuse: «Edificio Lila» o «2ºC». */
  name: string
}

/**
 * A dónde apunta un código. Hay dos clases y comparten espacio de
 * nombres, porque quien escribe manda seis caracteres y no dice de qué
 * son: el de una comunidad, que reparte el despacho en el portal, y el de
 * una vivienda concreta, que va en el contrato del inquilino.
 *
 * El de vivienda es además el único que tienen los pisos que gestionamos
 * en alquiler fuera de nuestras comunidades.
 */
export async function findDestinationByCode(
  codigo: string,
  supabase: Service,
): Promise<CodeDestination | null> {
  const { data: comunidad } = await supabase
    .from('communities')
    .select('id, name, firm_id')
    .eq('join_code', codigo)
    .maybeSingle()

  if (comunidad) {
    return {
      communityId: comunidad.id,
      propertyId: null,
      firmId: comunidad.firm_id,
      name: comunidad.name,
    }
  }

  const { data: vivienda } = await supabase
    .from('properties')
    .select('id, unit_number, community_id, firm_id, communities(name)')
    .eq('join_code', codigo)
    .maybeSingle()

  if (!vivienda) return null

  const comunidadNombre = (vivienda.communities as { name: string } | null)?.name
  return {
    communityId: vivienda.community_id,
    propertyId: vivienda.id,
    firmId: vivienda.firm_id,
    name: comunidadNombre
      ? `${vivienda.unit_number} · ${comunidadNombre}`
      : vivienda.unit_number,
  }
}

/**
 * Crea el vínculo, o devuelve el que ya hubiera. A partir de aquí ese
 * número entra solo, sin pasar por la bandeja.
 */
export async function ensureChannel(
  identifier: string,
  destino: {
    communityId: string | null
    firmId: string
    profileId?: string | null
    propertyId?: string | null
  },
  supabase: Service,
  kind: 'whatsapp' | 'email' = 'whatsapp',
): Promise<ChannelOption | null> {
  const { data, error } = await supabase
    .from('contact_channels')
    .upsert(
      {
        firm_id: destino.firmId,
        kind,
        identifier,
        community_id: destino.communityId,

        property_id: destino.propertyId ?? null,
        profile_id: destino.profileId ?? null,
      },
      // Las cuatro columnas del índice único, ni una menos: desde la 025
      // `property_id` entró en él, y Postgres rechaza un ON CONFLICT que no
      // case exactamente con un índice. Con tres, el upsert fallaba siempre.
      { onConflict: 'kind,identifier,community_id,property_id' },
    )
    .select('id, kind, firm_id, community_id, property_id, profile_id, display_name, communities(name)')
    .single()

  if (error || !data) {
    console.error('[intake/attribution] no se pudo crear el vínculo:', error?.message)
    return null
  }

  return {
    id: data.id,
    kind: data.kind,
    firm_id: data.firm_id,
    community_id: data.community_id,
    property_id: data.property_id,
    profile_id: data.profile_id,
    display_name: data.display_name,
    community_name: (data.communities as { name: string } | null)?.name ?? 'Su comunidad',
  }
}
