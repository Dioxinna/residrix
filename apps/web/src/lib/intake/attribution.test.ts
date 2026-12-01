import { describe, it, expect } from 'vitest'
import { extractJoinCode } from './attribution'

describe('extractJoinCode', () => {
  it('reconoce el código suelto', () => {
    expect(extractJoinCode('4F2A1C')).toBe('4F2A1C')
  })

  // Nadie copia un código con cuidado.
  it('tolera minúsculas, espacios y una palabra delante', () => {
    expect(extractJoinCode('  4f2a1c ')).toBe('4F2A1C')
    expect(extractJoinCode('alta 4f2a1c')).toBe('4F2A1C')
    expect(extractJoinCode('ALTA 4F2A-1C')).toBe('4F2A1C')
  })

  it('no busca códigos dentro de un aviso de verdad', () => {
    expect(extractJoinCode('Hay una gotera en el garaje 4F2A1C')).toBeNull()
    expect(extractJoinCode('Buenos días, no funciona el ascensor')).toBeNull()
  })

  it('rechaza lo que no es hexadecimal de seis', () => {
    expect(extractJoinCode('4F2A1')).toBeNull()
    expect(extractJoinCode('4F2A1CC')).toBeNull()
    expect(extractJoinCode('ZZZZZZ')).toBeNull()
    expect(extractJoinCode('')).toBeNull()
    expect(extractJoinCode(null)).toBeNull()
  })
})
