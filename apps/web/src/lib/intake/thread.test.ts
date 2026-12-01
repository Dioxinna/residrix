import { describe, it, expect } from 'vitest'
import {
  fallbackThreadTarget,
  validateThreadChoice,
  provisionalTitle,
  THREAD_WINDOW_MS,
  type OpenIncidence,
} from './thread'

const AHORA = Date.parse('2026-12-01T12:00:00Z')

function inc(id: string, hace_ms: number): OpenIncidence {
  return { id, title: id, created_at: new Date(AHORA - hace_ms).toISOString() }
}

describe('fallbackThreadTarget', () => {
  it('sin incidencias abiertas, es una nueva', () => {
    expect(fallbackThreadTarget([], AHORA)).toBeNull()
  })

  it('continúa la abierta de hace una hora', () => {
    expect(fallbackThreadTarget([inc('a', 60 * 60 * 1000)], AHORA)).toBe('a')
  })

  it('elige la más reciente cuando hay varias dentro de la ventana', () => {
    const abiertas = [inc('vieja', 20 * 60 * 60 * 1000), inc('nueva', 2 * 60 * 60 * 1000)]
    expect(fallbackThreadTarget(abiertas, AHORA)).toBe('nueva')
  })

  it('pasadas 24 h abre una nueva', () => {
    expect(fallbackThreadTarget([inc('a', THREAD_WINDOW_MS + 1000)], AHORA)).toBeNull()
  })

  it('justo en el límite todavía continúa', () => {
    expect(fallbackThreadTarget([inc('a', THREAD_WINDOW_MS)], AHORA)).toBe('a')
  })

  it('ignora fechas ausentes o ilegibles', () => {
    const rotas: OpenIncidence[] = [
      { id: 'sin-fecha', title: 'x', created_at: null },
      { id: 'basura', title: 'x', created_at: 'no es una fecha' },
    ]
    expect(fallbackThreadTarget(rotas, AHORA)).toBeNull()
  })

  it('ignora una fecha en el futuro', () => {
    // Un reloj desajustado no debe secuestrar el hilo.
    expect(fallbackThreadTarget([inc('futura', -60 * 60 * 1000)], AHORA)).toBeNull()
  })
})

describe('validateThreadChoice', () => {
  const abiertas = [inc('real', 1000)]

  it('acepta un id que existe', () => {
    expect(validateThreadChoice('real', abiertas)).toBe('real')
  })

  it('descarta un id inventado por la IA', () => {
    expect(validateThreadChoice('inventado', abiertas)).toBeNull()
  })

  it('trata null y undefined como «ninguna»', () => {
    expect(validateThreadChoice(null, abiertas)).toBeNull()
    expect(validateThreadChoice(undefined, abiertas)).toBeNull()
  })
})

describe('provisionalTitle', () => {
  it('usa el mensaje si es corto', () => {
    expect(provisionalTitle('Gotera en el 2A')).toBe('Gotera en el 2A')
  })

  it('aplana saltos de línea y espacios', () => {
    expect(provisionalTitle('  Gotera\n\n  en el 2A  ')).toBe('Gotera en el 2A')
  })

  it('corta por palabra y marca el corte', () => {
    const largo =
      'El ascensor lleva dos dias parado y hay vecinos mayores que no pueden bajar a la calle'
    const out = provisionalTitle(largo)
    expect(out.length).toBeLessThanOrEqual(61)
    expect(out.endsWith('…')).toBe(true)
    expect(out).not.toMatch(/\s…$/)
  })

  it('da un título genérico cuando el cuerpo viene vacío', () => {
    // Una foto sin pie de texto.
    expect(provisionalTitle('')).toBe('Incidencia recibida por WhatsApp')
    expect(provisionalTitle('   ')).toBe('Incidencia recibida por WhatsApp')
  })
})
