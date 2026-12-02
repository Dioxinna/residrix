import { redirect } from 'next/navigation'
import { createSupabaseServerClient, createSupabaseServiceClient } from '@/lib/supabase/server'
import type { UserRole } from '@residrix/types'

/** El piso que tiene alquilado, cuando lo tiene. */
export interface Tenancy {
  leaseId: string
  propertyId: string
  unitNumber: string
  communityName: string | null
  address: string | null
}

export interface ResidentContext {
  userId: string
  email: string
  fullName: string
  role: Exclude<UserRole, 'admin'>
  /**
   * Null para el inquilino de un piso que no está en ninguna comunidad
   * nuestra. No es un caso raro desde que se gestionan alquileres de
   * edificios ajenos.
   */
  communityId: string | null
  tenancy: Tenancy | null
}

/**
 * Comprobación autoritativa del rol contra profiles.
 *
 * El proxy enruta leyendo el rol del JWT (app_metadata) para no consultar la
 * base en cada request, pero esa copia puede quedarse obsoleta. Los layouts
 * revalidan aquí, que es la fuente de verdad.
 */
export async function requireResident(): Promise<ResidentContext> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, community_id')
    .eq('id', user.id)
    .single()

  if (!profile) redirect('/login')
  if (profile.role === 'admin') redirect('/dashboard')

  const tenancy = await findTenancy(user.id, user.email ?? null)

  // Sin comunidad y sin contrato no tiene nada que ver: su invitación
  // quedó a medias. Va a una ruta neutra, no a /login, porque el proxy
  // devuelve a los autenticados de /login a su zona y entrarían en bucle.
  if (!profile.community_id && !tenancy) redirect('/sin-comunidad')

  return {
    userId: user.id,
    email: user.email ?? '',
    fullName: profile.full_name ?? '',
    role: profile.role as Exclude<UserRole, 'admin'>,
    communityId: profile.community_id,
    tenancy,
  }
}

/**
 * El contrato vigente de quien entra. Primero por la cuenta enlazada y,
 * si no lo está, por el correo con el que el despacho firmó: así el
 * inquilino entra y ve su piso sin que nadie tenga que enlazar nada a
 * mano, y de paso se enlaza para la próxima.
 *
 * Va con rol de servicio porque, hasta que el enlace existe, la policy de
 * `leases` no le deja ver su propio contrato.
 */
async function findTenancy(userId: string, email: string | null): Promise<Tenancy | null> {
  const service = createSupabaseServiceClient()
  const columnas =
    'id, property_id, tenant_profile_id, properties(unit_number, address, communities(name))'

  const { data: enlazado } = await service
    .from('leases')
    .select(columnas)
    .eq('tenant_profile_id', userId)
    .eq('status', 'active')
    .maybeSingle()

  let fila = enlazado

  if (!fila && email) {
    const { data: porCorreo } = await service
      .from('leases')
      .select(columnas)
      .ilike('tenant_email', email)
      .eq('status', 'active')
      .maybeSingle()

    if (porCorreo) {
      await service
        .from('leases')
        .update({ tenant_profile_id: userId })
        .eq('id', porCorreo.id)
      fila = porCorreo
    }
  }

  if (!fila) return null

  const prop = fila.properties as
    | { unit_number: string; address: string | null; communities: { name: string } | null }
    | null
  if (!prop) return null

  return {
    leaseId: fila.id,
    propertyId: fila.property_id,
    unitNumber: prop.unit_number,
    communityName: prop.communities?.name ?? null,
    address: prop.address,
  }
}

/** Ruta de inicio según rol, usada tras el login y por el proxy. */
export function homePathForRole(role: string | null | undefined): string {
  return role && role !== 'admin' ? '/vecino' : '/dashboard'
}

/**
 * Espejo de requireResident para el panel de administrador.
 *
 * Defensa en profundidad: si un usuario todavía no tiene el rol copiado en
 * app_metadata (por ejemplo antes de aplicar la migración 015), el proxy lo
 * tratará como admin. Esta comprobación contra profiles lo corrige.
 */
export async function requireAdmin(): Promise<{ userId: string; email: string }> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile && profile.role !== 'admin') redirect('/vecino')

  return { userId: user.id, email: user.email ?? '' }
}
