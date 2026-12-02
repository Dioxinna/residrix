import { describe, expect, it } from 'vitest'
import {
  ADMIN_FEE_CENTS_PER_UNIT,
  FREE_UNITS,
  RENTAL_CENTS,
  TIER_PRICE,
  billableQuantity,
  breakEvenUnits,
  formatPrice,
  monthlyCents,
  priceBreakdown,
  takeRate,
} from './price'

describe('priceBreakdown', () => {
  it('suscribirse cuesta el mínimo aunque todo entre en el tramo gratis', () => {
    // El tramo gratuito no es un plan de 0 €: es no necesitar plan. Quien se
    // suscribe con diez viviendas lo hace por lo que trae el plan, y Stripe
    // le cobra la comisión fija del primer tramo igual.
    const r = priceBreakdown({ tier: 'pro', units: 10 })
    expect(r.unitsCents).toBe(0)
    expect(r.totalCents).toBe(TIER_PRICE.pro.minMonthlyCents)
    expect(r.minimumApplies).toBe(true)
  })

  it('las primeras unidades no suman al importe', () => {
    expect(priceBreakdown({ tier: 'pro', units: FREE_UNITS }).unitsCents).toBe(0)
    expect(priceBreakdown({ tier: 'total', units: FREE_UNITS }).unitsCents).toBe(0)
  })

  it('pasado el tramo gratis manda el mínimo del plan', () => {
    // 26 unidades: 1 cobrable × 0,35 € = 0,35 €, muy por debajo de los 49 €.
    const r = priceBreakdown({ tier: 'pro', units: 26 })
    expect(r.unitsCents).toBe(35)
    expect(r.totalCents).toBe(TIER_PRICE.pro.minMonthlyCents)
    expect(r.minimumApplies).toBe(true)
    expect(r.minimumTopUpCents).toBe(4900 - 35)
  })

  it('el despacho grande paga por unidad y el mínimo no pinta nada', () => {
    // 20 comunidades de 30 viviendas.
    const r = priceBreakdown({ tier: 'pro', units: 600 })
    expect(r.unitsCents).toBe((600 - FREE_UNITS) * 35)
    expect(r.totalCents).toBe(r.unitsCents)
    expect(r.minimumApplies).toBe(false)
  })

  it('los alquileres suman en su propia línea', () => {
    const r = priceBreakdown({ tier: 'pro', units: 600, rentals: 4 })
    expect(r.rentalsCents).toBe(4 * RENTAL_CENTS)
    expect(r.totalCents).toBe(r.unitsCents + r.rentalsCents)
  })

  it('los alquileres no cuentan para el mínimo: van en otra línea de factura', () => {
    // El mínimo es la comisión fija del precio del plan en Stripe, y un
    // segundo item no la puede absorber.
    const r = priceBreakdown({ tier: 'pro', units: 0, rentals: 3 })
    expect(r.unitsCents).toBe(0)
    expect(r.rentalsCents).toBe(600)
    expect(r.totalCents).toBe(TIER_PRICE.pro.minMonthlyCents + 600)
  })

  it('ignora unidades negativas y decimales en vez de facturarlas', () => {
    expect(priceBreakdown({ tier: 'pro', units: -40 }).unitsCents).toBe(0)
    expect(priceBreakdown({ tier: 'pro', units: 600.9 }).unitsCents).toBe(
      (600 - FREE_UNITS) * 35,
    )
  })

  it('subir de plan nunca duplica la factura', () => {
    const units = 600
    const base = monthlyCents({ tier: 'base', units })
    const pro = monthlyCents({ tier: 'pro', units })
    const total = monthlyCents({ tier: 'total', units })
    expect(pro).toBeGreaterThan(base)
    expect(total).toBeGreaterThan(pro)
    expect(pro).toBeLessThan(base * 2)
    expect(total).toBeLessThan(pro * 2)
  })
})

describe('TIER_PRICE', () => {
  it('cada mínimo es múltiplo exacto de su precio por unidad', () => {
    // Es lo que permite montarlo en Stripe como precio escalonado con el
    // mínimo de tarifa fija en el primer tramo: si no cuadra, la factura y
    // el panel se separan unos céntimos en el punto de equilibrio.
    for (const { perUnitCents, minMonthlyCents } of Object.values(TIER_PRICE)) {
      expect(minMonthlyCents % perUnitCents).toBe(0)
    }
  })

  it('el escalonado de Stripe da lo mismo que priceBreakdown', () => {
    for (const tier of ['base', 'pro', 'total'] as const) {
      const { perUnitCents, minMonthlyCents } = TIER_PRICE[tier]
      const corte = breakEvenUnits(tier)
      for (const cobrables of [0, 1, corte - 1, corte, corte + 1, 575, 2375]) {
        for (const rentals of [0, 3]) {
          // Lo que facturaría Stripe: la línea del plan con el precio
          // escalonado (tramo 1 comisión fija, tramo 2 por unidad sobre el
          // exceso) más la línea suelta de los alquileres. La cantidad nunca
          // baja de 1, como la manda el checkout.
          const cantidad = Math.max(1, cobrables)
          const plan = minMonthlyCents + Math.max(0, cantidad - corte) * perUnitCents
          const stripe = plan + rentals * RENTAL_CENTS

          const nuestro = monthlyCents({ tier, units: cobrables + FREE_UNITS, rentals })
          expect(nuestro).toBe(stripe)
        }
      }
    }
  })
})

describe('breakEvenUnits', () => {
  it('dice a partir de cuántas unidades deja de mandar el mínimo', () => {
    expect(breakEvenUnits('base')).toBe(125)
    expect(breakEvenUnits('pro')).toBe(140)
    expect(breakEvenUnits('total')).toBe(160)
  })

  it('en el punto de equilibrio el por-unidad ya alcanza al mínimo', () => {
    for (const tier of ['base', 'pro', 'total'] as const) {
      const units = breakEvenUnits(tier) + FREE_UNITS
      const r = priceBreakdown({ tier, units })
      expect(r.unitsCents).toBeGreaterThanOrEqual(TIER_PRICE[tier].minMonthlyCents)
      expect(r.minimumApplies).toBe(false)
    }
  })
})

describe('billableQuantity', () => {
  it('es lo que va a Stripe: unidades reales menos el tramo gratis', () => {
    expect(billableQuantity(600)).toBe(600 - FREE_UNITS)
    expect(billableQuantity(10)).toBe(0)
  })
})

describe('takeRate', () => {
  it('null cuando no hay unidades contra las que comparar', () => {
    expect(takeRate(4900, 0)).toBeNull()
  })

  it('el despacho grande nos paga una fracción pequeña de lo que ingresa', () => {
    const units = 600
    const tasa = takeRate(monthlyCents({ tier: 'pro', units }), units)!
    expect(tasa).toBeLessThan(0.06)
  })

  it('el modelo viejo por comunidad se llevaba cuatro veces más en fincas pequeñas', () => {
    // 8 viviendas, 25 €/comunidad del plan Pro anterior.
    const antes = takeRate(2500, 8)!
    expect(antes).toBeGreaterThan(0.4)
    // Ahora esa finca entra entera en el tramo gratis y no necesita plan.
    expect(priceBreakdown({ tier: 'pro', units: 8 }).unitsCents).toBe(0)
  })
})

describe('ADMIN_FEE_CENTS_PER_UNIT', () => {
  it('es la mediana de las guías del sector, 6 €/vivienda/mes', () => {
    expect(ADMIN_FEE_CENTS_PER_UNIT).toBe(600)
  })
})

describe('formatPrice', () => {
  it('se come los céntimos cuando no los hay', () => {
    expect(formatPrice(4900)).toBe('49 €')
    expect(formatPrice(2500)).toBe('25 €')
  })

  it('los mantiene cuando sí los hay', () => {
    expect(formatPrice(20125)).toBe('201,25 €')
    expect(formatPrice(35)).toBe('0,35 €')
  })
})
