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
  /**
   * False cuando la abrió otro vecino de la misma comunidad. Un mensaje
   * puede unirse a una ajena —el portal es de todos y el problema es uno
   * solo—, pero nunca sin que el vecino lo confirme: la IA empareja por
   * parecido y dos goteras distintas se parecen mucho.
   */
  propia: boolean
}

export type IntakeDecision =
  | { kind: 'not_incidence'; reason: string }
  | { kind: 'append'; incidenceId: string }
  /**
   * Hay que preguntarle. Dos motivos distintos con la misma respuesta:
   * `ajena` false es «tienes el #N abierto y esto parece otra cosa», y
   * `ajena` true es «ya hay un #N abierto en tu comunidad y esto se le
   * parece».
   */
  | { kind: 'ask'; incidenceId: string; reference: number; title: string; ajena: boolean }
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
  const propias = abiertas.filter((a) => a.propia)

  // Sin veredicto no hay con qué comparar contra lo de los demás: la regla
  // de respaldo solo mira lo del propio remitente, como siempre.
  if (!triage) {
    const destino = fallbackThreadTarget(propias, ahora)
    return destino ? { kind: 'append', incidenceId: destino } : { kind: 'create' }
  }

  if (!triage.is_incidence) {
    return { kind: 'not_incidence', reason: triage.reason?.trim() || 'No parece una incidencia.' }
  }

  const continuada = resolveContinues(triage.continues_reference, abiertas)
  if (continuada) {
    // La suya se continúa sin más: ya sabemos que es él quien la abrió.
    if (continuada.propia) return { kind: 'append', incidenceId: continuada.id }

    return {
      kind: 'ask',
      incidenceId: continuada.id,
      reference: continuada.reference,
      title: continuada.title,
      ajena: true,
    }
  }

  // La IA dice que es algo nuevo. Si no tiene nada abierto no hay nada que
  // preguntar; si lo tiene, decide el vecino, que es quien lo sabe. Aquí
  // solo cuentan las suyas: preguntarle por la de otro cuando la IA ya ha
  // dicho que no se parecen es ruido.
  const masReciente = mostRecent(propias)
  if (!masReciente) return { kind: 'create' }

  return {
    kind: 'ask',
    incidenceId: masReciente.id,
    reference: masReciente.reference,
    title: masReciente.title,
    ajena: false,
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

/**
 * Un mensaje sin texto, sin foto y sin nota de voz no dice nada: una
 * reacción, un contacto compartido, o algo que el parser todavía no sabe
 * leer. Antes entraba al hilo de la incidencia como «(mensaje sin texto)»,
 * y si no había ninguna abierta llegaba a abrir una.
 */
export function esMensajeVacio(mensaje: {
  body?: string | null
  media_paths?: string[] | null
}): boolean {
  return !(mensaje.body ?? '').trim() && (mensaje.media_paths ?? []).length === 0
}
