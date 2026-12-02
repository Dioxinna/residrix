import { describe, it, expect } from 'vitest'
import { formatCents, parseEurosToCents, hasExpired } from './rentals'

describe('parseEurosToCents', () => {
  it('entiende lo que teclea un administrador español', () => {
    expect(parseEurosToCents('750')).toBe(75000)
    expect(parseEurosToCents('750,50')).toBe(75050)
    expect(parseEurosToCents('1.200,00 €')).toBe(120000)
    expect(parseEurosToCents(' 950 ')).toBe(95000)
  })

  // Mejor que el formulario avise a que se guarde un cero en silencio.
  it('devuelve null en vez de inventarse un importe', () => {
    expect(parseEurosToCents('')).toBeNull()
    expect(parseEurosToCents('mil')).toBeNull()
    expect(parseEurosToCents('750,555')).toBeNull()
    expect(parseEurosToCents('-750')).toBeNull()
  })
})

describe('formatCents', () => {
  it('pinta euros con dos decimales', () => {
    // El espacio antes del € es fino (U+00A0): se compara por dígitos.
    expect(formatCents(75050).replace(/\s/g, ' ')).toBe('750,50 €')
  })

  it('sin importe pone un guion, no un cero', () => {
    expect(formatCents(null)).toBe('—')
    expect(formatCents(undefined)).toBe('—')
  })
})

describe('hasExpired', () => {
  const hoy = new Date('2026-12-02T10:00:00Z')

  it('un contrato vigente con fin pasado está vencido', () => {
    expect(hasExpired({ status: 'active', ends_on: '2026-11-30' }, hoy)).toBe(true)
  })

  it('el último día todavía cuenta', () => {
    expect(hasExpired({ status: 'active', ends_on: '2026-12-02' }, hoy)).toBe(false)
  })

  it('sin fecha de fin no vence nunca', () => {
    expect(hasExpired({ status: 'active', ends_on: null }, hoy)).toBe(false)
  })

  it('lo que ya está terminado no se avisa como vencido', () => {
    expect(hasExpired({ status: 'ended', ends_on: '2020-01-01' }, hoy)).toBe(false)
  })
})
