/**
 * Comprueba que el precio que hay en Stripe es el que esta app cree que es.
 *
 * Hace falta porque el cambio de modelo —de euros por comunidad a céntimos por
 * unidad— no cambia las `STRIPE_PRICE_ID_*`. Si se despliega apuntando todavía
 * a los precios viejos, el checkout mandaría «575» como cantidad contra un
 * precio de 25 € la unidad: 14.375 € al mes en vez de 201,25 €. Más vale
 * negarse a cobrar que cobrar eso.
 */

import type Stripe from 'stripe'
import type { Tier } from '../stripe'

export interface PriceMismatch {
  /** Para enseñar en la respuesta; no lo ve el vecino, lo ve quien despliega. */
  message: string
}

/**
 * `null` si el precio encaja. Acepta dos formas:
 *
 * - **Escalonado** (`tiered`), que es la recomendada: el primer tramo lleva el
 *   mínimo del plan como `flat_amount` y el resto cobra por unidad.
 * - **Por unidad** a secas, si se prefiere llevar el mínimo de otra manera.
 */
export function checkTierPrice(price: Stripe.Price, tier: Tier): PriceMismatch | null {
  if (price.recurring?.interval !== 'month') {
    return {
      message: `El precio ${price.id} del plan ${tier.name} no es mensual.`,
    }
  }

  if (price.billing_scheme === 'tiered') {
    const tramos = price.tiers
    // Sin `expand: ['tiers']` no vienen los tramos; no es un desajuste, es que
    // no se han pedido, así que no se bloquea por ello.
    if (!tramos || tramos.length === 0) return null

    const ultimo = tramos[tramos.length - 1]
    const porUnidad = ultimo.unit_amount ?? 0
    if (porUnidad !== tier.pricePerUnitCents) {
      return {
        message:
          `El plan ${tier.name} cobra ${porUnidad} céntimos por unidad en Stripe y ` +
          `${tier.pricePerUnitCents} en la app. Corrige el precio ${price.id}.`,
      }
    }

    const minimo = tramos[0].flat_amount ?? 0
    if (minimo !== tier.minMonthlyCents) {
      return {
        message:
          `El mínimo del plan ${tier.name} es ${minimo} céntimos en Stripe y ` +
          `${tier.minMonthlyCents} en la app. Corrige el precio ${price.id}.`,
      }
    }

    return null
  }

  if (price.unit_amount !== tier.pricePerUnitCents) {
    return {
      message:
        `El plan ${tier.name} cuesta ${price.unit_amount} céntimos por unidad en Stripe y ` +
        `${tier.pricePerUnitCents} en la app. Si el precio ${price.id} sigue siendo el ` +
        'viejo por comunidad, crea uno nuevo por unidad y cambia la variable de entorno.',
    }
  }

  return null
}
