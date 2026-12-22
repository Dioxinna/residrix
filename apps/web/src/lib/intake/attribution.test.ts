import { readFileSync } from 'node:fs'
import { join } from 'node:path'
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

/**
 * Esto no prueba lógica, prueba un contrato con la base: el `onConflict`
 * de un upsert tiene que nombrar exactamente las columnas del índice
 * único, o Postgres rechaza la sentencia entera (42P10). La 025 metió
 * `property_id` en el índice y los dos upserts se quedaron con tres
 * columnas, así que durante semanas ningún vecino pudo darse de alta con
 * su código: el mensaje se marcaba como código válido y no pasaba nada
 * más, sin un solo error a la vista.
 */
describe('contrato del upsert de contact_channels', () => {
  const COLUMNAS = 'kind,identifier,community_id,property_id'

  it('el índice único de la migración 025 tiene estas columnas', () => {
    const sql = readFileSync(
      join(__dirname, '../../../../../packages/supabase/migrations/025_standalone_rentals.sql'),
      'utf8',
    )
    const declarado = sql
      .match(/unique nulls not distinct \(([^)]+)\)/)?.[1]
      .split(',')
      .map((c) => c.trim())
      .join(',')
    expect(declarado).toBe(COLUMNAS)
  })

  it('los upserts nombran esas mismas columnas', () => {
    const fuentes = [
      readFileSync(join(__dirname, 'attribution.ts'), 'utf8'),
      readFileSync(join(__dirname, '../../app/api/intake/link/route.ts'), 'utf8'),
    ]
    for (const fuente of fuentes) {
      const usos = [...fuente.matchAll(/onConflict: '([^']+)'/g)].map((m) => m[1])
      expect(usos.length).toBeGreaterThan(0)
      for (const uso of usos) expect(uso).toBe(COLUMNAS)
    }
  })
})
