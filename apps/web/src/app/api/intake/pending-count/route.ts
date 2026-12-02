import { createSupabaseServerClient, createSupabaseServiceClient } from '@/lib/supabase/server'
import { firmHasFeature } from '@/lib/auth/feature-gate'
import { pendingForFirm } from '@/lib/intake/pending'

export const runtime = 'nodejs'

/**
 * Cuántos mensajes esperan en la bandeja. Lo pide la insignia del menú
 * después de pintar la página, y no el layout: calcularlo son seis consultas
 * y no merece retrasar cada navegación del panel.
 */
export async function GET() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  if (!(await firmHasFeature('intake'))) return Response.json({ count: 0 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, firm_id')
    .eq('id', user.id)
    .single()
  if (!profile?.firm_id || profile.role !== 'admin') {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  // RLS ya limita estas a las comunidades de su firma.
  const { data: communities } = await supabase.from('communities').select('id')

  const pendientes = await pendingForFirm(
    createSupabaseServiceClient(),
    profile.firm_id,
    (communities ?? []).map((c) => c.id),
  )

  return Response.json({ count: pendientes.length })
}
