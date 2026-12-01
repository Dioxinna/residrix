import { describe, it, expect } from 'vitest'
import { decideIntake, resolveContinues, type OpenIncidenceRef } from './decide'
import type { TriageOutput } from '@/lib/ai/types'

const AHORA = Date.parse('2026-12-01T12:00:00Z')
const HORA = 60 * 60 * 1000

function inc(id: string, reference: number, hace_ms: number, title = 'Gotera'): OpenIncidenceRef {
  return { id, reference, title, created_at: new Date(AHORA - hace_ms).toISOString() }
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
    expect(d).toMatchObject({ kind: 'ask', incidenceId: 'a', reference: 7 })
  })

  it('algo nuevo sin nada abierto se crea sin preguntar', () => {
    expect(decideIntake(triage(), [], AHORA)).toEqual({ kind: 'create' })
  })

  it('algo nuevo habiendo una abierta pregunta por la más reciente', () => {
    const abiertas = [inc('vieja', 3, 50 * HORA, 'Ascensor'), inc('nueva', 8, 2 * HORA, 'Portal')]
    const d = decideIntake(triage(), abiertas, AHORA)
    expect(d).toEqual({ kind: 'ask', incidenceId: 'nueva', reference: 8, title: 'Portal' })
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
