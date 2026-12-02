import { describe, expect, it } from 'vitest'
import { MAX_LOTE, parseBulkRequest, planBulkUpdate } from './bulk'

const ID = '11111111-2222-4333-8444-555555555555'
const OTRO = '66666666-7777-4888-8999-aaaaaaaaaaaa'
const COM = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff'

describe('parseBulkRequest', () => {
  it('acepta un lote con un cambio', () => {
    const r = parseBulkRequest({ ids: [ID], patch: { status: 'resolved' } })
    expect(r).toEqual({ ok: true, ids: [ID], patch: { status: 'resolved' } })
  })

  it('quita los ids repetidos en vez de actualizar dos veces', () => {
    const r = parseBulkRequest({ ids: [ID, ID, OTRO], patch: { urgency: 'high' } })
    expect(r.ok && r.ids).toEqual([ID, OTRO])
  })

  it('rechaza una selección vacía', () => {
    expect(parseBulkRequest({ ids: [], patch: { status: 'open' } })).toEqual({
      ok: false,
      error: 'No has seleccionado ninguna incidencia',
    })
  })

  it('rechaza un lote desmesurado', () => {
    const muchos = Array.from({ length: MAX_LOTE + 1 }, () => ID)
    const r = parseBulkRequest({ ids: muchos, patch: { status: 'open' } })
    expect(r.ok).toBe(false)
  })

  it('rechaza un id que no es un uuid', () => {
    const r = parseBulkRequest({ ids: ['; drop table'], patch: { status: 'open' } })
    expect(r).toEqual({ ok: false, error: 'Hay identificadores que no son válidos' })
  })

  it('rechaza valores inventados en vez de dejarlos llegar a la base', () => {
    for (const patch of [
      { status: 'archivada' },
      { urgency: 'altisima' },
      { category: 'jardineria' },
      { communityId: 'la del centro' },
    ]) {
      expect(parseBulkRequest({ ids: [ID], patch }).ok).toBe(false)
    }
  })

  it('rechaza un patch sin ningún campo: no es un cambio', () => {
    expect(parseBulkRequest({ ids: [ID], patch: {} })).toEqual({
      ok: false,
      error: 'No has elegido ningún cambio',
    })
  })

  it('ignora campos que no se pueden tocar en lote', () => {
    const r = parseBulkRequest({
      ids: [ID],
      patch: { status: 'closed', title: 'otro', reported_by: OTRO, firm_id: OTRO },
    })
    expect(r.ok && r.patch).toEqual({ status: 'closed' })
  })

  it('rechaza un cuerpo que no es un objeto', () => {
    expect(parseBulkRequest(null).ok).toBe(false)
    expect(parseBulkRequest('ids').ok).toBe(false)
  })
})

describe('planBulkUpdate', () => {
  const ahora = new Date('2026-12-02T10:00:00.000Z')
  const filas = [
    { id: ID, scope: 'community' },
    { id: OTRO, scope: 'rental' },
  ]

  it('al resolver pone la fecha, o el recuento del panel se la salta', () => {
    const plan = planBulkUpdate({ status: 'resolved' }, filas, ahora)
    expect(plan.comun).toEqual({
      status: 'resolved',
      resolved_at: '2026-12-02T10:00:00.000Z',
    })
  })

  it('cerrar no es resolver: no inventa fecha de resolución', () => {
    expect(planBulkUpdate({ status: 'closed' }, filas, ahora).comun).toEqual({
      status: 'closed',
    })
  })

  it('reabrir tampoco toca la fecha', () => {
    expect(planBulkUpdate({ status: 'open' }, filas, ahora).comun).toEqual({ status: 'open' })
  })

  it('la comunidad se salta las de alquiler, que cuelgan de una vivienda', () => {
    const plan = planBulkUpdate({ communityId: COM }, filas, ahora)
    expect(plan.conComunidad).toEqual([ID])
    expect(plan.saltadosPorAlquiler).toEqual([OTRO])
    expect(plan.comun).toEqual({})
  })

  it('sin cambio de comunidad no se mira el scope de nadie', () => {
    const plan = planBulkUpdate({ urgency: 'low' }, filas, ahora)
    expect(plan.conComunidad).toEqual([])
    expect(plan.saltadosPorAlquiler).toEqual([])
  })

  it('combina los tres campos comunes en un solo update', () => {
    const plan = planBulkUpdate(
      { status: 'in_progress', urgency: 'critical', category: 'elevator' },
      filas,
      ahora,
    )
    expect(plan.comun).toEqual({
      status: 'in_progress',
      urgency: 'critical',
      category: 'elevator',
    })
  })

  it('una incidencia sin scope cuenta como de comunidad, que es lo que había antes de la 025', () => {
    const plan = planBulkUpdate({ communityId: COM }, [{ id: ID, scope: null }], ahora)
    expect(plan.conComunidad).toEqual([ID])
  })
})
