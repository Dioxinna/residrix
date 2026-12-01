import { describe, expect, it } from 'vitest'
import { SYSTEM_PROMPT, MEETING_SUMMARY_SYSTEM, TRIAGE_SYSTEM, triageUserMessage } from './prompt'

describe('SYSTEM_PROMPT (incidence classification)', () => {
  it('asks for strict JSON output', () => {
    expect(SYSTEM_PROMPT).toMatch(/JSON/)
  })
  it('documents all four urgency levels', () => {
    for (const level of ['low', 'medium', 'high', 'critical']) {
      expect(SYSTEM_PROMPT).toContain(level)
    }
  })
  it('lists the provider types the schema allows', () => {
    for (const p of ['plumber', 'electrician', 'elevator_technician', 'general_maintenance']) {
      expect(SYSTEM_PROMPT).toContain(p)
    }
  })
  it('explains the group_key convention', () => {
    expect(SYSTEM_PROMPT).toMatch(/group_key/)
  })
})

describe('TRIAGE_SYSTEM', () => {
  it('pide los tres campos del veredicto', () => {
    for (const campo of ['is_incidence', 'reason', 'continues_reference']) {
      expect(TRIAGE_SYSTEM).toContain(campo)
    }
  })

  // La regla que evita el error caro: perder el aviso de un vecino.
  it('manda decidir que sí ante la duda', () => {
    expect(TRIAGE_SYSTEM).toMatch(/Ante la duda, true/i)
  })

  it('prohíbe inventarse números de aviso', () => {
    expect(TRIAGE_SYSTEM).toMatch(/No inventes/i)
  })
})

describe('triageUserMessage', () => {
  it('enumera los avisos abiertos con su número', () => {
    const salida = triageUserMessage({
      text: 'Sigue goteando',
      abiertas: [{ reference: 7, title: 'Gotera en el 2A' }],
    })
    expect(salida).toContain('#7: Gotera en el 2A')
    expect(salida).toContain('Sigue goteando')
  })

  it('dice explícitamente que no hay ninguno, en vez de callarse', () => {
    const salida = triageUserMessage({ text: 'No va el ascensor', abiertas: [] })
    expect(salida).toContain('(ninguno)')
  })
})

describe('MEETING_SUMMARY_SYSTEM', () => {
  it('enforces the four required markdown sections', () => {
    expect(MEETING_SUMMARY_SYSTEM).toContain('## Resumen ejecutivo')
    expect(MEETING_SUMMARY_SYSTEM).toContain('## Temas tratados')
    expect(MEETING_SUMMARY_SYSTEM).toContain('## Acuerdos')
    expect(MEETING_SUMMARY_SYSTEM).toContain('## Pendientes')
  })
  it('forbids hallucinating facts', () => {
    expect(MEETING_SUMMARY_SYSTEM).toMatch(/No inventes/i)
  })
  it('demands markdown-only output (no code fence)', () => {
    expect(MEETING_SUMMARY_SYSTEM).toMatch(/SOLO el markdown/i)
  })
})
