import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import type { UserRole } from '@residrix/types'

export interface ResidentContext {
  userId: string
  email: string
  fullName: string
  role: Exclude<UserRole, 'admin'>
  communityId: string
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

  // Un vecino sin comunidad no tiene nada que ver: su invitación quedó a
  // medias. Va a una ruta neutra, no a /login, porque el proxy devuelve a los
  // autenticados de /login a su zona y entrarían en bucle.
  if (!profile.community_id) redirect('/sin-comunidad')

  return {
    userId: user.id,
    email: user.email ?? '',
    fullName: profile.full_name ?? '',
    role: profile.role as Exclude<UserRole, 'admin'>,
    communityId: profile.community_id,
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
