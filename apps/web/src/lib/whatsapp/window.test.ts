import { describe, it, expect } from 'vitest'
import { needsTemplate, windowMinutesLeft } from './window'

const AHORA = Date.parse('2026-12-02T12:00:00Z')
const HORA = 60 * 60 * 1000

describe('needsTemplate', () => {
  it('dentro de las 24 h vale texto libre', () => {
    expect(needsTemplate(new Date(AHORA - 2 * HORA).toISOString(), AHORA)).toBe(false)
  })

  // Justo en el límite Meta ya rechaza, así que se tira de plantilla.
  it('a las 24 h clavadas ya hace falta plantilla', () => {
    expect(needsTemplate(new Date(AHORA - 24 * HORA).toISOString(), AHORA)).toBe(true)
  })

  it('un canal al que nunca ha escrito necesita plantilla', () => {
    expect(needsTemplate(null, AHORA)).toBe(true)
    expect(needsTemplate(undefined, AHORA)).toBe(true)
  })

  it('una fecha ilegible no abre la ventana', () => {
    expect(needsTemplate('ayer por la tarde', AHORA)).toBe(true)
  })

  // Un reloj adelantado no debe abrir una ventana que no existe.
  it('una fecha futura tampoco', () => {
    expect(needsTemplate(new Date(AHORA + HORA).toISOString(), AHORA)).toBe(true)
  })

  it('acepta un Date además de la cadena', () => {
    expect(needsTemplate(new Date(AHORA - HORA), AHORA)).toBe(false)
  })
})

describe('windowMinutesLeft', () => {
  it('cuenta lo que queda', () => {
    expect(windowMinutesLeft(new Date(AHORA - 23 * HORA).toISOString(), AHORA)).toBe(60)
  })

  it('cerrada es cero, no negativo', () => {
    expect(windowMinutesLeft(new Date(AHORA - 48 * HORA).toISOString(), AHORA)).toBe(0)
    expect(windowMinutesLeft(null, AHORA)).toBe(0)
  })
})
