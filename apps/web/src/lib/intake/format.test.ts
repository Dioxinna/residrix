import { describe, it, expect } from 'vitest'
import {
  formatPhone,
  formatSender,
  formatReference,
  formatExternalReporter,
  referenceFromQuery,
} from './format'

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

describe('formatReference', () => {
  it('antepone la almohadilla', () => {
    expect(formatReference(1041)).toBe('#1041')
  })

  // Las filas se leen antes de que la migración las numere en algún entorno
  // viejo: mejor nada que «#null».
  it('sin número no pinta nada', () => {
    expect(formatReference(null)).toBe('')
    expect(formatReference(undefined)).toBe('')
  })
})

describe('referenceFromQuery', () => {
  it('acepta el número con y sin almohadilla', () => {
    expect(referenceFromQuery('#1041')).toBe(1041)
    expect(referenceFromQuery(' 1041 ')).toBe(1041)
  })

  it('una búsqueda con texto no es una referencia', () => {
    expect(referenceFromQuery('portal 3')).toBeNull()
    expect(referenceFromQuery('gotera')).toBeNull()
    expect(referenceFromQuery('')).toBeNull()
  })

  it('el cero y los negativos no son referencias', () => {
    expect(referenceFromQuery('0')).toBeNull()
    expect(referenceFromQuery('-4')).toBeNull()
  })
})

describe('formatExternalReporter', () => {
  it('con nombre de WhatsApp, nombre y teléfono', () => {
    expect(
      formatExternalReporter({ kind: 'whatsapp', identifier: '34600112233', display_name: 'Ana' }),
    ).toBe('Ana · +34 600 112 233')
  })

  it('sin nombre, solo el teléfono legible', () => {
    expect(formatExternalReporter({ kind: 'whatsapp', identifier: '34600112233' })).toBe(
      '+34 600 112 233',
    )
  })

  it('el correo no se toca', () => {
    expect(
      formatExternalReporter({ kind: 'email', identifier: 'ana@example.com', display_name: '  ' }),
    ).toBe('ana@example.com')
  })
})
