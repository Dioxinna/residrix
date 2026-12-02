import { describe, expect, it } from 'vitest'
import {
  MAX_CUERPO,
  MAX_TITULO,
  announcementParams,
  flattenParam,
} from './announcement'

describe('flattenParam', () => {
  it('se come los saltos de línea, que Meta rechaza', () => {
    expect(flattenParam('Corte de agua.\n\nEl martes de 9 a 14.')).toBe(
      'Corte de agua. El martes de 9 a 14.',
    )
  })

  it('se come tabuladores y espacios seguidos', () => {
    expect(flattenParam('uno\t\tdos     tres')).toBe('uno dos tres')
  })

  it('no deja espacios al principio ni al final', () => {
    expect(flattenParam('  hola  ')).toBe('hola')
  })
})

describe('announcementParams', () => {
  const base = {
    communityName: 'Edificio Mar Azul',
    title: 'Corte de agua',
    body: 'El martes de 9:00 a 14:00.',
  }

  it('devuelve los tres huecos de la plantilla', () => {
    expect(announcementParams(base)).toEqual([
      'Edificio Mar Azul',
      'Corte de agua',
      'El martes de 9:00 a 14:00.',
    ])
  })

  it('marca la urgencia en el título: si no, llegan todos iguales', () => {
    expect(announcementParams({ ...base, severity: 'urgent' })[1]).toBe(
      'URGENTE: Corte de agua',
    )
    expect(announcementParams({ ...base, severity: 'warning' })[1]).toBe(
      'Importante: Corte de agua',
    )
    expect(announcementParams({ ...base, severity: 'info' })[1]).toBe('Corte de agua')
  })

  it('ningún parámetro lleva saltos de línea aunque el comunicado los tenga', () => {
    const params = announcementParams({
      ...base,
      title: 'Dos\nlíneas',
      body: 'Primer párrafo.\n\nSegundo párrafo.',
    })
    for (const p of params) expect(p).not.toMatch(/[\n\r\t]/)
    expect(params[2]).toBe('Primer párrafo. Segundo párrafo.')
  })

  it('recorta el cuerpo largo por palabra entera y lo marca', () => {
    const cuerpo = 'palabra '.repeat(200)
    const [, , recortado] = announcementParams({ ...base, body: cuerpo })
    expect(recortado.length).toBeLessThanOrEqual(MAX_CUERPO)
    expect(recortado.endsWith('…')).toBe(true)
    expect(recortado).not.toMatch(/\s…$/)
  })

  it('un título larguísimo tampoco se come el presupuesto', () => {
    const [, titulo] = announcementParams({ ...base, title: 'x'.repeat(500) })
    expect(titulo.length).toBeLessThanOrEqual(MAX_TITULO)
  })

  it('el cuerpo renderizado cabe en los 1024 de WhatsApp', () => {
    // Texto fijo de la plantilla, sin los huecos.
    const FIJO =
      'Comunicado de la comunidad .\n\n\n\n\n\nPuedes responder a este mensaje si tienes alguna duda.'
    const params = announcementParams({
      communityName: 'c'.repeat(200),
      title: 't'.repeat(400),
      body: 'b'.repeat(3000),
      severity: 'urgent',
    })
    const total = FIJO.length + params.reduce((n, p) => n + p.length, 0)
    expect(total).toBeLessThanOrEqual(1024)
  })

  it('un cuerpo que cabe justo no se toca', () => {
    const cuerpo = 'a'.repeat(MAX_CUERPO)
    expect(announcementParams({ ...base, body: cuerpo })[2]).toBe(cuerpo)
  })
})
