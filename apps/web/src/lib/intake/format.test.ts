import { describe, it, expect } from 'vitest'
import { formatPhone, formatSender } from './format'

describe('formatPhone', () => {
  it('parte un móvil español con prefijo', () => {
    expect(formatPhone('34600112233')).toBe('+34 600 112 233')
  })

  it('parte un móvil sin prefijo', () => {
    expect(formatPhone('600112233')).toBe('600 112 233')
  })

  it('no pierde dígitos con prefijos de otra longitud', () => {
    const salida = formatPhone('5215512345678')
    expect(salida.replace(/\D/g, '')).toBe('5215512345678')
  })

  it('devuelve tal cual lo que no parece un teléfono', () => {
    expect(formatPhone('vecina@example.com')).toBe('vecina@example.com')
    expect(formatPhone('+34 600 11 22 33')).toBe('+34 600 11 22 33')
    expect(formatPhone('12345')).toBe('12345')
  })
})

describe('formatSender', () => {
  it('formatea los teléfonos y deja el correo intacto', () => {
    expect(formatSender('whatsapp', '34600112233')).toBe('+34 600 112 233')
    expect(formatSender('email', 'Vecina@Example.com')).toBe('Vecina@Example.com')
  })
})
