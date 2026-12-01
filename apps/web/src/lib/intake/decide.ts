/**
 * Qué hacer con un mensaje entrante ya vinculado a una comunidad: abrir
 * incidencia, añadirlo a una abierta, preguntarle al vecino, o nada porque
 * no es una incidencia.
 *
 * Pura a propósito: no toca base de datos ni red, así que las cuatro ramas
 * se prueban sin montar nada.
 */
import type { TriageOutput } from '@/lib/ai/types'
import { fallbackThreadTarget, type OpenIncidence } from './thread'

export interface OpenIncidenceRef extends OpenIncidence {
  reference: number
}

export type IntakeDecision =
  | { kind: 'not_incidence'; reason: string }
  | { kind: 'append'; incidenceId: string }
  /** Hay una abierta y la IA cree que esto es otra cosa: que lo diga el vecino. */
  | { kind: 'ask'; incidenceId: string; reference: number; title: string }
  | { kind: 'create' }

/**
 * `triage` es null cuando no se llegó a llamar a la IA: el despacho no la
 * tiene en su plan, o el remitente agotó su tope diario. En ese caso manda
 * la regla determinista de 24 h, que es como se comportaba antes de todo
 * esto.
 */
export function decideIntake(
  triage: TriageOutput | null,
  abiertas: OpenIncidenceRef[],
  ahora: number = Date.now(),
): IntakeDecision {
  if (!triage) {
    const destino = fallbackThreadTarget(abiertas, ahora)
    return destino ? { kind: 'append', incidenceId: destino } : { kind: 'create' }
  }

  if (!triage.is_incidence) {
    return { kind: 'not_incidence', reason: triage.reason?.trim() || 'No parece una incidencia.' }
  }

  const continuada = resolveContinues(triage.continues_reference, abiertas)
  if (continuada) return { kind: 'append', incidenceId: continuada.id }

  // La IA dice que es algo nuevo. Si no hay nada abierto no hay nada que
  // preguntar; si lo hay, decide el vecino, que es quien lo sabe.
  const masReciente = mostRecent(abiertas)
  if (!masReciente) return { kind: 'create' }

  return {
    kind: 'ask',
    incidenceId: masReciente.id,
    reference: masReciente.reference,
    title: masReciente.title,
  }
}

/**
 * Un modelo puede devolver un número que no existe, o el de otra persona.
 * Solo valen las referencias que de verdad se le enumeraron.
 */
export function resolveContinues(
  referencia: number | null | undefined,
  abiertas: OpenIncidenceRef[],
): OpenIncidenceRef | null {
  if (typeof referencia !== 'number' || !Number.isFinite(referencia)) return null
  return abiertas.find((a) => a.reference === referencia) ?? null
}

function mostRecent(abiertas: OpenIncidenceRef[]): OpenIncidenceRef | null {
  let mejor: { inc: OpenIncidenceRef; t: number } | null = null
  for (const inc of abiertas) {
    if (!inc.created_at) continue
    const t = new Date(inc.created_at).getTime()
    if (Number.isNaN(t)) continue
    if (!mejor || t > mejor.t) mejor = { inc, t }
  }
  return mejor?.inc ?? null
}
