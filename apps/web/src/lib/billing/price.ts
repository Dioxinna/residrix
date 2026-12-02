/**
 * Lo que cobramos, y por qué se cobra así.
 *
 * El administrador factura a la comunidad **por unidad** —vivienda o local—,
 * no por edificio: el estándar del sector son 4-10 €/vivienda/mes con un
 * mínimo para fincas pequeñas. Cobrar nosotros por comunidad desacoplaba
 * nuestro precio del suyo: en una finca de 8 viviendas nos llevábamos cerca
 * del 40 % de sus honorarios, y en una de 120 apenas el 3 %. El mismo precio
 * para dos negocios que no se parecen.
 *
 * Así que cobramos en su misma unidad, con un mínimo **por despacho** y no
 * por comunidad, porque un mínimo por comunidad penaliza justo al cliente que
 * queremos: el que crece.
 *
 * Todo en céntimos. Los 0,35 € por unidad no son representables en binario y
 * multiplicarlos por 600 unidades arrastra el error hasta la factura.
 */

import type { TierKey } from '../stripe'
import { formatCents } from '../rentals'

/**
 * Unidades que no se cobran. Sustituye a la «primera comunidad gratis»: con
 * precio por unidad, regalar un edificio de 150 viviendas no tenía sentido.
 */
export const FREE_UNITS = 25

/** Lo que cuesta cada piso de alquiler gestionado, al mes. */
export const RENTAL_CENTS = 200

export interface PriceInput {
  tier: TierKey
  /** Unidades declaradas en las comunidades: viviendas y locales. */
  units: number
  /** Pisos gestionados en alquiler, que se facturan aparte. */
  rentals?: number
}

export interface PriceBreakdown {
  /** Unidades × precio por unidad. */
  unitsCents: number
  /** Pisos de alquiler × RENTAL_CENTS. */
  rentalsCents: number
  /** Lo que sube la factura por no llegar al mínimo del plan. */
  minimumTopUpCents: number
  /** Lo que se factura al mes. Es el importe final: no se le añade nada. */
  totalCents: number
  /** Si el mínimo del plan es lo que manda en esta factura. */
  minimumApplies: boolean
}

interface TierPrice {
  perUnitCents: number
  minMonthlyCents: number
}

/**
 * Las tres bandas. La relación entre ellas importa más que los números
 * sueltos: cada salto cuesta algo menos del doble que el anterior, de modo
 * que subir de plan nunca duplica la factura.
 *
 * Cada mínimo es múltiplo exacto de su precio por unidad, y no por estética:
 * en Stripe esto se configura como precio escalonado con el mínimo de tarifa
 * fija en el primer tramo, y solo cuadra con `priceBreakdown` si el tramo
 * acaba justo donde el por-unidad alcanza al mínimo. Con 89 € a 0,55 € la
 * unidad, el panel y la factura discrepaban diez céntimos.
 */
export const TIER_PRICE: Record<TierKey, TierPrice> = {
  base: { perUnitCents: 20, minMonthlyCents: 2500 },
  pro: { perUnitCents: 35, minMonthlyCents: 4900 },
  total: { perUnitCents: 55, minMonthlyCents: 8800 },
}

/** Unidades a partir de las cuales el mínimo del plan deja de aplicarse. */
export function breakEvenUnits(tier: TierKey): number {
  const { perUnitCents, minMonthlyCents } = TIER_PRICE[tier]
  return Math.ceil(minMonthlyCents / perUnitCents)
}

/**
 * Lo que se factura al mes.
 *
 * El mínimo se aplica **solo a la línea del plan**, no al total, porque así es
 * como lo cobra Stripe: el mínimo es la comisión fija del primer tramo del
 * precio del plan, y un segundo item de factura —los alquileres— no lo puede
 * absorber. Sumarlos antes de aplicar el mínimo hacía que el panel enseñase
 * 25 € donde Stripe iba a cobrar 31.
 *
 * Y el mínimo se aplica siempre que haya suscripción, aunque todas las
 * unidades entren en el tramo gratis: quien se suscribe a Pro con diez
 * viviendas lo hace por la IA, y eso cuesta el mínimo del plan. El tramo
 * gratuito no es un plan de 0 €, es no necesitar plan.
 */
export function priceBreakdown({ tier, units, rentals = 0 }: PriceInput): PriceBreakdown {
  const { perUnitCents, minMonthlyCents } = TIER_PRICE[tier]

  const cobrables = Math.max(0, Math.floor(units) - FREE_UNITS)
  const unitsCents = cobrables * perUnitCents
  const planCents = Math.max(unitsCents, minMonthlyCents)
  const rentalsCents = Math.max(0, Math.floor(rentals)) * RENTAL_CENTS

  return {
    unitsCents,
    rentalsCents,
    minimumTopUpCents: planCents - unitsCents,
    totalCents: planCents + rentalsCents,
    minimumApplies: planCents > unitsCents,
  }
}

/** Atajo para cuando solo interesa el importe. */
export function monthlyCents(input: PriceInput): number {
  return priceBreakdown(input).totalCents
}

/**
 * Las unidades que se mandan a Stripe como `quantity`. Son las cobrables de
 * verdad, no las infladas para alcanzar el mínimo: el mínimo lo aplica Stripe
 * con un precio escalonado (`tiered`, `flat_amount` en el primer tramo), para
 * que la factura diga «320 unidades» y no una cifra inventada por nosotros.
 */
export function billableQuantity(units: number): number {
  return Math.max(0, Math.floor(units) - FREE_UNITS)
}

/**
 * Lo que el administrador ingresa por esas mismas unidades, a 6 €/vivienda,
 * que es la mediana de las guías del sector. Sirve para enseñarle en pantalla
 * qué parte de sus honorarios se lleva Residrix.
 */
export const ADMIN_FEE_CENTS_PER_UNIT = 600

export function takeRate(totalCents: number, units: number): number | null {
  const suyo = Math.floor(units) * ADMIN_FEE_CENTS_PER_UNIT
  if (suyo <= 0) return null
  return totalCents / suyo
}

const EUROS_EXACTOS = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 0,
})

/**
 * Como `formatCents`, pero sin los céntimos cuando no los hay: en una página
 * de precios «49 €» se lee de un vistazo y «49,00 €» parece una factura.
 */
export function formatPrice(cents: number): string {
  return cents % 100 === 0 ? EUROS_EXACTOS.format(cents / 100) : formatCents(cents)
}
