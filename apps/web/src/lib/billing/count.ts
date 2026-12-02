/**
 * Las cantidades que se facturan, contadas desde la base de datos.
 *
 * Las unidades salen de `communities.units_count`, que el administrador
 * declara al dar de alta la finca y es el mismo número que le pasa a la
 * comunidad en su presupuesto. **No se cuentan las filas de `properties`**:
 * esa tabla se rellenó en la 024 desde los `profiles` ya registrados, así que
 * infravalora cualquier comunidad donde no se hayan dado de alta todos los
 * vecinos, y facturar por ella haría que la factura bajase cuando un vecino
 * se borra la cuenta.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'

export interface BillableCounts {
  /** Comunidades dadas de alta. */
  communities: number
  /** Suma de unidades declaradas en esas comunidades. */
  units: number
  /** Pisos gestionados en alquiler, que van en su propia línea. */
  rentals: number
}

export async function countBillable(
  // Sirve igual con el cliente de servicio y con el de sesión: lo que decide
  // qué se ve es el firm_id, no el rol.
  supabase: SupabaseClient<Database>,
  firmId: string,
): Promise<BillableCounts> {
  const [comunidades, alquileres] = await Promise.all([
    supabase.from('communities').select('units_count').eq('firm_id', firmId),
    supabase
      .from('properties')
      .select('id', { count: 'exact', head: true })
      .eq('firm_id', firmId)
      .eq('kind', 'rental'),
  ])

  const filas = comunidades.data ?? []

  return {
    communities: filas.length,
    units: filas.reduce((suma, c) => suma + Math.max(0, c.units_count ?? 0), 0),
    rentals: alquileres.count ?? 0,
  }
}
