import { describe, expect, it } from 'vitest'
import type Stripe from 'stripe'
import { checkTierPrice } from './verify'
import { TIERS } from '../stripe'

/** Lo justo de un Stripe.Price para lo que mira `checkTierPrice`. */
function precio(parcial: Partial<Stripe.Price>): Stripe.Price {
  return {
    id: 'price_test',
    recurring: { interval: 'month' },
    billing_scheme: 'per_unit',
    unit_amount: null,
    tiers: undefined,
    ...parcial,
  } as Stripe.Price
}

describe('checkTierPrice', () => {
  it('acepta un precio por unidad que coincide', () => {
    expect(checkTierPrice(precio({ unit_amount: 35 }), TIERS.pro)).toBeNull()
  })

  it('rechaza el precio viejo por comunidad', () => {
    const fallo = checkTierPrice(precio({ unit_amount: 2500 }), TIERS.pro)
    expect(fallo).not.toBeNull()
    expect(fallo!.message).toContain('2500')
    expect(fallo!.message).toContain('35')
  })

  it('rechaza un precio que no es mensual', () => {
    const fallo = checkTierPrice(
      precio({ unit_amount: 35, recurring: { interval: 'year' } as Stripe.Price.Recurring }),
      TIERS.pro,
    )
    expect(fallo!.message).toContain('no es mensual')
  })

  it('acepta un escalonado con el mínimo y el por-unidad correctos', () => {
    const p = precio({
      billing_scheme: 'tiered',
      tiers: [
        { flat_amount: 4900, unit_amount: 0, up_to: 140 },
        { flat_amount: null, unit_amount: 35, up_to: null },
      ] as Stripe.Price.Tier[],
    })
    expect(checkTierPrice(p, TIERS.pro)).toBeNull()
  })

  it('rechaza un escalonado cuyo mínimo no es el del plan', () => {
    const p = precio({
      billing_scheme: 'tiered',
      tiers: [
        { flat_amount: 9000, unit_amount: 0, up_to: 140 },
        { flat_amount: null, unit_amount: 35, up_to: null },
      ] as Stripe.Price.Tier[],
    })
    expect(checkTierPrice(p, TIERS.pro)!.message).toContain('mínimo')
  })

  it('no bloquea cuando los tramos no se han pedido a Stripe', () => {
    expect(
      checkTierPrice(precio({ billing_scheme: 'tiered', tiers: undefined }), TIERS.pro),
    ).toBeNull()
  })
})
