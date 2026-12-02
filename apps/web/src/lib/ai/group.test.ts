import { describe, expect, it } from 'vitest'
import { groupByAiKey } from './group'

const inc = (ai_group_key: string | null, urgency: string, id = '') => ({
  ai_group_key,
  urgency,
  id,
})

describe('groupByAiKey', () => {
  it('sin incidencias no hay grupos', () => {
    expect(groupByAiKey([])).toEqual([])
  })

  it('junta las que comparten patrón', () => {
    const g = groupByAiKey([
      inc('gotera-3a', 'high', 'a'),
      inc('ascensor', 'low', 'b'),
      inc('gotera-3a', 'medium', 'c'),
    ])
    expect(g).toHaveLength(2)
    expect(g[0].key).toBe('gotera-3a')
    expect(g[0].items.map((i) => i.id)).toEqual(['a', 'c'])
  })

  it('dentro del grupo manda la urgencia', () => {
    const g = groupByAiKey([
      inc('x', 'low', 'baja'),
      inc('x', 'critical', 'critica'),
      inc('x', 'medium', 'media'),
    ])
    expect(g[0].items.map((i) => i.id)).toEqual(['critica', 'media', 'baja'])
  })

  it('entre grupos manda el más urgente', () => {
    const g = groupByAiKey([
      inc('tibio', 'medium'),
      inc('urgente', 'critical'),
    ])
    expect(g.map((x) => x.key)).toEqual(['urgente', 'tibio'])
  })

  it('a igual urgencia, primero el que afecta a más vecinos', () => {
    const g = groupByAiKey([
      inc('uno', 'high'),
      inc('tres', 'high'),
      inc('tres', 'high'),
      inc('tres', 'high'),
    ])
    expect(g[0].key).toBe('tres')
  })

  it('las que no tienen patrón van al final, no se pierden', () => {
    const g = groupByAiKey([
      inc(null, 'critical', 'suelta'),
      inc('x', 'low', 'agrupada'),
    ])
    expect(g.map((x) => x.key)).toEqual(['x', null])
    expect(g[1].items.map((i) => i.id)).toEqual(['suelta'])
  })

  it('una urgencia desconocida no se cuela por delante de las críticas', () => {
    const g = groupByAiKey([inc('raro', 'inventada'), inc('serio', 'critical')])
    expect(g[0].key).toBe('serio')
  })
})
