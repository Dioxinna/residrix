import { describe, expect, it } from 'vitest'
import { incidencePhotoPath } from './incidence-photo'

describe('incidencePhotoPath', () => {
  it('deja pasar una ruta tal cual', () => {
    expect(incidencePhotoPath('abc-123/1764370000000.jpg')).toBe('abc-123/1764370000000.jpg')
  })

  it('saca la ruta de una URL pública antigua', () => {
    expect(
      incidencePhotoPath(
        'https://proyecto.supabase.co/storage/v1/object/public/incidence-photos/abc-123/1764370000000.jpg',
      ),
    ).toBe('abc-123/1764370000000.jpg')
  })

  it('descodifica los caracteres escapados de la URL', () => {
    expect(
      incidencePhotoPath(
        'https://proyecto.supabase.co/storage/v1/object/public/incidence-photos/abc-123/foto%20uno.jpg',
      ),
    ).toBe('abc-123/foto uno.jpg')
  })

  it('devuelve null si la URL no apunta al bucket de fotos', () => {
    expect(incidencePhotoPath('https://ejemplo.com/otra/cosa.jpg')).toBeNull()
  })
})

describe('incidencePhotoPath con parámetros de consulta', () => {
  it('ignora lo que vaya después de la ruta', () => {
    expect(
      incidencePhotoPath(
        'https://proyecto.supabase.co/storage/v1/object/public/incidence-photos/abc-123/foto.jpg?t=1',
      ),
    ).toBe('abc-123/foto.jpg')
  })
})
