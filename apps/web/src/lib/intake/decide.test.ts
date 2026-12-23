import { describe, it, expect } from 'vitest'
import {
  decideIntake,
  esMensajeVacio,
  resolveContinues,
  type OpenIncidenceRef,
} from './decide'
import type { TriageOutput } from '@/lib/ai/types'

const AHORA = Date.parse('2026-12-01T12:00:00Z')
const HORA = 60 * 60 * 1000

function inc(
  id: string,
  reference: number,
  hace_ms: number,
  title = 'Gotera',
  propia = true,
): OpenIncidenceRef {
  return { id, reference, title, propia, created_at: new Date(AHORA - hace_ms).toISOString() }
}

/** La misma incidencia, pero abierta por otro vecino de la comunidad. */
function ajena(id: string, reference: number, hace_ms: number, title = 'Gotera'): OpenIncidenceRef {
  return inc(id, reference, hace_ms, title, false)
}

function triage(over: Partial<TriageOutput> = {}): TriageOutput {
  return { is_incidence: true, reason: 'Describe una avería.', continues_reference: null, ...over }
}

describe('decideIntake', () => {
  it('sin IA y sin nada abierto, abre una nueva', () => {
    expect(decideIntake(null, [], AHORA)).toEqual({ kind: 'create' })
  })

  it('sin IA cae en la regla de 24 h', () => {
    const d = decideIntake(null, [inc('a', 7, 2 * HORA)], AHORA)
    expect(d).toEqual({ kind: 'append', incidenceId: 'a' })
  })

  it('sin IA, una abierta de hace tres días no secuestra el hilo', () => {
    expect(decideIntake(null, [inc('a', 7, 72 * HORA)], AHORA)).toEqual({ kind: 'create' })
  })

  it('un «gracias» no es incidencia y lleva su motivo', () => {
    const d = decideIntake(triage({ is_incidence: false, reason: 'Es un agradecimiento.' }), [], AHORA)
    expect(d).toEqual({ kind: 'not_incidence', reason: 'Es un agradecimiento.' })
  })

  it('si la IA no da motivo, se pone uno', () => {
    const d = decideIntake(triage({ is_incidence: false, reason: '   ' }), [], AHORA)
    expect(d).toMatchObject({ kind: 'not_incidence', reason: 'No parece una incidencia.' })
  })

  it('continúa la incidencia que señala la IA', () => {
    const abiertas = [inc('a', 7, 2 * HORA), inc('b', 9, 1 * HORA)]
    const d = decideIntake(triage({ continues_reference: 7 }), abiertas, AHORA)
    expect(d).toEqual({ kind: 'append', incidenceId: 'a' })
  })

  // Un número inventado no debe arrastrar el mensaje a una incidencia ajena.
  it('una referencia que no existe se ignora y se pregunta', () => {
    const abiertas = [inc('a', 7, 2 * HORA)]
    const d = decideIntake(triage({ continues_reference: 999 }), abiertas, AHORA)
    expect(d).toMatchObject({ kind: 'ask', incidenceId: 'a', reference: 7, ajena: false })
  })

  it('algo nuevo sin nada abierto se crea sin preguntar', () => {
    expect(decideIntake(triage(), [], AHORA)).toEqual({ kind: 'create' })
  })

  it('algo nuevo habiendo una abierta pregunta por la más reciente', () => {
    const abiertas = [inc('vieja', 3, 50 * HORA, 'Ascensor'), inc('nueva', 8, 2 * HORA, 'Portal')]
    const d = decideIntake(triage(), abiertas, AHORA)
    expect(d).toEqual({
      kind: 'ask',
      incidenceId: 'nueva',
      reference: 8,
      title: 'Portal',
      ajena: false,
    })
  })

  // Lo que motiva todo esto: dos vecinos avisando de la misma luz fundida
  // son un problema, no dos. Pero unirlo lo confirma él, no la IA.
  it('si lo abierto es de otro vecino, se pregunta en vez de añadir', () => {
    const abiertas = [ajena('a', 7, 2 * HORA, 'No hay luz en el pasillo')]
    const d = decideIntake(triage({ continues_reference: 7 }), abiertas, AHORA)
    expect(d).toEqual({
      kind: 'ask',
      incidenceId: 'a',
      reference: 7,
      title: 'No hay luz en el pasillo',
      ajena: true,
    })
  })

  it('la suya se continúa sin preguntar nada', () => {
    const abiertas = [inc('a', 7, 2 * HORA)]
    const d = decideIntake(triage({ continues_reference: 7 }), abiertas, AHORA)
    expect(d).toEqual({ kind: 'append', incidenceId: 'a' })
  })

  // Si la IA ya ha dicho que no se parecen, preguntarle por el aviso de
  // otro vecino es ruido: de eso no sabe nada.
  it('algo nuevo no pregunta por la incidencia de otro', () => {
    const d = decideIntake(triage(), [ajena('a', 7, 1 * HORA)], AHORA)
    expect(d).toEqual({ kind: 'create' })
  })

  it('la regla de respaldo no mete nada en la incidencia de otro', () => {
    expect(decideIntake(null, [ajena('a', 7, 2 * HORA)], AHORA)).toEqual({ kind: 'create' })
  })
})

describe('resolveContinues', () => {
  const abiertas = [inc('a', 7, HORA)]

  it('null es «es algo nuevo»', () => {
    expect(resolveContinues(null, abiertas)).toBeNull()
  })

  it('acepta la referencia que existe', () => {
    expect(resolveContinues(7, abiertas)?.id).toBe('a')
  })

  it('rechaza lo que no es un número', () => {
    expect(resolveContinues(Number.NaN, abiertas)).toBeNull()
  })
})

describe('esMensajeVacio', () => {
  it('un mensaje sin texto ni adjuntos está vacío', () => {
    expect(esMensajeVacio({ body: '', media_paths: [] })).toBe(true)
    expect(esMensajeVacio({ body: null, media_paths: null })).toBe(true)
    expect(esMensajeVacio({})).toBe(true)
  })

  it('los espacios en blanco no cuentan como texto', () => {
    expect(esMensajeVacio({ body: '   \n  ' })).toBe(true)
  })

  it('una foto sin pie no está vacía', () => {
    expect(esMensajeVacio({ body: '', media_paths: ['abc/0.jpg'] })).toBe(false)
  })

  it('un texto cualquiera no está vacío', () => {
    expect(esMensajeVacio({ body: 'ok', media_paths: [] })).toBe(false)
  })
})
