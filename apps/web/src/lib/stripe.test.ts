import { describe, expect, it } from 'vitest'
import { TIERS, TIER_ORDER, tierForPriceId } from './stripe'

describe('TIERS', () => {
  it('three tiers in pricing order', () => {
    expect(TIER_ORDER).toEqual(['base', 'pro', 'total'])
  })

  it('prices match landing claims', () => {
    expect(TIERS.base.pricePerUnitCents).toBe(20)
    expect(TIERS.pro.pricePerUnitCents).toBe(35)
    expect(TIERS.total.pricePerUnitCents).toBe(55)
  })

  it('minimums match landing claims', () => {
    expect(TIERS.base.minMonthlyCents).toBe(2500)
    expect(TIERS.pro.minMonthlyCents).toBe(4900)
    expect(TIERS.total.minMonthlyCents).toBe(8800)
  })

  it('cada plan cuesta más por unidad que el anterior', () => {
    expect(TIERS.pro.pricePerUnitCents).toBeGreaterThan(TIERS.base.pricePerUnitCents)
    expect(TIERS.total.pricePerUnitCents).toBeGreaterThan(TIERS.pro.pricePerUnitCents)
  })

  it('feature lists are derived (pro contains "Todo lo de Base")', () => {
    expect(TIERS.pro.features[0]).toMatch(/Todo lo de Base/)
    expect(TIERS.total.features[0]).toMatch(/Todo lo de Pro/)
  })

  it('no se anuncia lo que está fuera del menú del panel', () => {
    // Prometer en precios algo que el administrador no encuentra al entrar
    // es peor que no ofrecerlo.
    const todas = TIER_ORDER.flatMap((k) => TIERS[k].features)
    for (const fuera of [
      'Documentación compartida',
      'Gastos básicos',
      'Liquidaciones',
      'Informes automáticos',
    ]) {
      expect(todas).not.toContain(fuera)
    }
  })

  it('cada plan sigue anunciando algo', () => {
    for (const k of TIER_ORDER) expect(TIERS[k].features.length).toBeGreaterThan(0)
  })

  it('feature lists are non-empty and contain expected features', () => {
    expect(TIERS.base.features).toContain('Gestión de incidencias')
    expect(TIERS.pro.features).toContain('Agente IA de incidencias')
    expect(TIERS.total.features).toContain('Transcripción de juntas')
  })
})

describe('tierForPriceId', () => {
  it('null on null/undefined/empty', () => {
    expect(tierForPriceId(null)).toBeNull()
    expect(tierForPriceId(undefined)).toBeNull()
    expect(tierForPriceId('')).toBeNull()
  })

  it('null on unknown price', () => {
    expect(tierForPriceId('price_fake_999')).toBeNull()
  })

  it('matches configured price ids (when set)', () => {
    // No test sin env: en CI las STRIPE_PRICE_ID_* están vacías y los
    // tier ids son strings vacíos, así que `price_*` no encaja con `''`.
    // Skipear assertion positiva si todas las price IDs están vacías.
    const allEmpty = TIER_ORDER.every((k) => !TIERS[k].priceId)
    if (allEmpty) return
    for (const k of TIER_ORDER) {
      if (TIERS[k].priceId) {
        expect(tierForPriceId(TIERS[k].priceId)).toBe(k)
      }
    }
  })
})
