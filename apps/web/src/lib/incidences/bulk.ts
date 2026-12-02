/**
 * Edición en lote de incidencias: qué se puede cambiar y a qué filas.
 *
 * La parte delicada no es el UPDATE, es decidir a qué filas se aplica cada
 * campo. Mover una incidencia de alquiler a una comunidad la dejaría
 * colgando de dos sitios a la vez —tiene `property_id`, y el edificio donde
 * está el piso puede no ser tuyo—, así que ese campo se salta esas filas en
 * vez de fallar entero: quien selecciona treinta y una es de alquiler no
 * quiere que no se haga nada.
 */

import type {
  IncidenceCategory,
  IncidenceStatus,
  IncidenceUrgency,
} from '@residrix/types'

export const STATUSES: readonly IncidenceStatus[] = [
  'open',
  'in_progress',
  'pending_neighbor',
  'resolved',
  'closed',
]

export const URGENCIES: readonly IncidenceUrgency[] = ['low', 'medium', 'high', 'critical']

export const CATEGORIES: readonly IncidenceCategory[] = [
  'plumbing',
  'electricity',
  'cleaning',
  'elevator',
  'structure',
  'access',
  'noise',
  'other',
]

/** Más de esto en una sola llamada es un error de quien la hace, no un lote. */
export const MAX_LOTE = 200

export interface BulkPatch {
  status?: IncidenceStatus
  urgency?: IncidenceUrgency
  category?: IncidenceCategory
  /** Solo se aplica a las incidencias de comunidad. */
  communityId?: string
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type BulkParse =
  | { ok: true; ids: string[]; patch: BulkPatch }
  | { ok: false; error: string }

/**
 * Valida lo que llega del navegador. Nada de fiarse de que el desplegable
 * solo mande valores buenos: un `status` inventado saldría como un 500 feo
 * del check de la base en vez de como un «eso no existe».
 */
export function parseBulkRequest(body: unknown): BulkParse {
  if (typeof body !== 'object' || body === null) return { ok: false, error: 'Cuerpo inválido' }
  const { ids, patch } = body as { ids?: unknown; patch?: unknown }

  if (!Array.isArray(ids) || ids.length === 0) {
    return { ok: false, error: 'No has seleccionado ninguna incidencia' }
  }
  if (ids.length > MAX_LOTE) {
    return { ok: false, error: `Demasiadas de una vez: el máximo son ${MAX_LOTE}` }
  }
  if (!ids.every((id) => typeof id === 'string' && UUID.test(id))) {
    return { ok: false, error: 'Hay identificadores que no son válidos' }
  }

  if (typeof patch !== 'object' || patch === null) {
    return { ok: false, error: 'No has elegido ningún cambio' }
  }
  const p = patch as Record<string, unknown>
  const limpio: BulkPatch = {}

  if (p.status !== undefined) {
    if (!STATUSES.includes(p.status as IncidenceStatus)) {
      return { ok: false, error: 'Estado desconocido' }
    }
    limpio.status = p.status as IncidenceStatus
  }
  if (p.urgency !== undefined) {
    if (!URGENCIES.includes(p.urgency as IncidenceUrgency)) {
      return { ok: false, error: 'Urgencia desconocida' }
    }
    limpio.urgency = p.urgency as IncidenceUrgency
  }
  if (p.category !== undefined) {
    if (!CATEGORIES.includes(p.category as IncidenceCategory)) {
      return { ok: false, error: 'Categoría desconocida' }
    }
    limpio.category = p.category as IncidenceCategory
  }
  if (p.communityId !== undefined) {
    if (typeof p.communityId !== 'string' || !UUID.test(p.communityId)) {
      return { ok: false, error: 'Comunidad inválida' }
    }
    limpio.communityId = p.communityId
  }

  if (Object.keys(limpio).length === 0) {
    return { ok: false, error: 'No has elegido ningún cambio' }
  }

  return { ok: true, ids: [...new Set(ids as string[])], patch: limpio }
}

export interface IncidenceScopeRow {
  id: string
  scope: string | null
}

/** Lo que se le manda a la base, ya con `resolved_at` si procede. */
export interface BulkCommonUpdate {
  status?: IncidenceStatus
  urgency?: IncidenceUrgency
  category?: IncidenceCategory
  resolved_at?: string
}

export interface BulkPlan {
  /** Campos que valen para cualquier incidencia seleccionada. */
  comun: BulkCommonUpdate
  /** Ids a los que además se les cambia la comunidad. */
  conComunidad: string[]
  /** Ids de alquiler que se quedan sin cambio de comunidad. */
  saltadosPorAlquiler: string[]
}

/**
 * Reparte el cambio en como mucho dos UPDATE: uno con lo que vale para
 * todas y otro con la comunidad, que solo se aplica a las de comunidad.
 *
 * `resolved_at` se rellena aquí y no en la base: la pantalla de detalle ya
 * lo hacía así al resolver una a una, y sin esto el recuento de «resueltas
 * este mes» del panel se saltaría justo las que se cierran en lote.
 */
export function planBulkUpdate(
  patch: BulkPatch,
  filas: IncidenceScopeRow[],
  ahora: Date = new Date(),
): BulkPlan {
  const comun: BulkCommonUpdate = {}
  if (patch.status !== undefined) {
    comun.status = patch.status
    if (patch.status === 'resolved') comun.resolved_at = ahora.toISOString()
  }
  if (patch.urgency !== undefined) comun.urgency = patch.urgency
  if (patch.category !== undefined) comun.category = patch.category

  const conComunidad: string[] = []
  const saltadosPorAlquiler: string[] = []
  if (patch.communityId !== undefined) {
    for (const f of filas) {
      if (f.scope === 'rental') saltadosPorAlquiler.push(f.id)
      else conComunidad.push(f.id)
    }
  }

  return { comun, conComunidad, saltadosPorAlquiler }
}
