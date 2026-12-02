import { createSupabaseServerClient } from '@/lib/supabase/server'
import { parseBulkRequest, planBulkUpdate } from '@/lib/incidences/bulk'

export const runtime = 'nodejs'

/**
 * Cambia varias incidencias de una vez.
 *
 * Con el cliente de sesión, no con el de servicio: así la RLS de
 * `incidences_update_admin` decide qué puede tocar cada despacho, y mover
 * una incidencia a la comunidad de otro es imposible sin que esta ruta
 * tenga que repetir la regla. Lo que no sea suyo simplemente no se
 * actualiza, y el recuento que vuelve lo dice.
 */
export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()
  if (profile?.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Cuerpo inválido' }, { status: 400 })
  }

  const parsed = parseBulkRequest(body)
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 })

  // El scope hace falta antes de tocar nada para saber a quién se le puede
  // cambiar la comunidad. La misma lectura confirma de paso cuáles ve.
  const { data: filas, error: errLectura } = await supabase
    .from('incidences')
    .select('id, scope')
    .in('id', parsed.ids)
  if (errLectura) return Response.json({ error: errLectura.message }, { status: 500 })
  if (!filas || filas.length === 0) {
    return Response.json({ error: 'No se encontró ninguna de esas incidencias' }, { status: 404 })
  }

  const plan = planBulkUpdate(parsed.patch, filas)
  const visibles = filas.map((f) => f.id)
  let actualizadas = 0

  if (Object.keys(plan.comun).length > 0) {
    const { data, error } = await supabase
      .from('incidences')
      .update(plan.comun)
      .in('id', visibles)
      .select('id')
    if (error) return Response.json({ error: error.message }, { status: 500 })
    actualizadas = data?.length ?? 0
  }

  let movidas = 0
  if (plan.conComunidad.length > 0) {
    const { data, error } = await supabase
      .from('incidences')
      .update({ community_id: parsed.patch.communityId })
      .in('id', plan.conComunidad)
      .select('id')
    if (error) return Response.json({ error: error.message }, { status: 500 })
    movidas = data?.length ?? 0
    actualizadas = Math.max(actualizadas, movidas)
  }

  return Response.json({
    actualizadas,
    movidas,
    // Las que pidió y no puede ver: de otro despacho, o ya borradas.
    ajenas: parsed.ids.length - visibles.length,
    saltadasPorAlquiler: plan.saltadosPorAlquiler.length,
  })
}
