'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import type { Tier, TierKey } from '@/lib/stripe'
import { FREE_UNITS, breakEvenUnits, formatPrice, priceBreakdown } from '@/lib/billing/price'
import { formatCents } from '@/lib/rentals'

/**
 * Ya no se elige una cantidad: las unidades son las que el administrador tiene
 * declaradas en sus comunidades. Pedírselas aquí era pedirle el mismo dato dos
 * veces y dejar que la factura y el panel discrepasen.
 */
export function TierCards({
  tiers,
  currentTier,
  units,
  rentals,
}: {
  tiers: Tier[]
  currentTier: TierKey | null
  units: number
  rentals: number
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [pendingKey, setPendingKey] = useState<TierKey | null>(null)

  function action(tier: Tier) {
    setPendingKey(tier.key)
    if (currentTier === null) {
      startTransition(async () => {
        const res = await fetch('/api/billing/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tier: tier.key }),
        })
        const body = await res.json().catch(() => ({}))
        setPendingKey(null)
        if (!res.ok || !body.url) {
          toast.error(body.error ?? 'No se pudo iniciar el checkout')
          return
        }
        window.location.href = body.url
      })
      return
    }

    if (currentTier === tier.key) return

    startTransition(async () => {
      const res = await fetch('/api/billing/change-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier: tier.key }),
      })
      const body = await res.json().catch(() => ({}))
      setPendingKey(null)
      if (!res.ok) {
        toast.error(body.error ?? 'No se pudo cambiar el plan')
        return
      }
      toast.success(`Cambiado al plan ${tier.name}`)
      router.refresh()
    })
  }

  return (
    <>
      <div className="bg-surface border border-(--glass-border) rounded-lg p-4 mb-4 text-sm text-ink-soft">
        Se factura sobre tus <strong className="text-ink">{units} unidades</strong> declaradas
        {rentals > 0 && <> y {rentals} piso{rentals === 1 ? '' : 's'} en alquiler</>}. Las primeras{' '}
        {FREE_UNITS} unidades no se cobran, y la cifra se ajusta sola cuando das de alta o quitas
        una comunidad.
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {tiers.map((tier) => {
          const isCurrent = currentTier === tier.key
          const isBusy = pendingKey === tier.key
          const estimate = priceBreakdown({ tier: tier.key, units, rentals })
          const cta = currentTier === null
            ? `Suscribirse — ${formatPrice(estimate.totalCents)}/mes`
            : isCurrent
              ? 'Plan actual'
              : `Cambiar a ${tier.name}`

          return (
            <div
              key={tier.key}
              className={`relative rounded-xl border p-5 flex flex-col ${
                isCurrent
                  ? 'bg-violet-500/5 border-brand ring-2 ring-brand'
                  : 'bg-surface border-(--glass-border)'
              }`}
            >
              {isCurrent && (
                <span className="absolute -top-2.5 left-5 bg-brand text-white text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded">
                  Tu plan
                </span>
              )}

              <h3 className="text-ink text-lg font-semibold">{tier.name}</h3>
              <p className="text-ink-faint text-xs mb-4">{tier.tagline}</p>

              <div className="mb-1">
                <span className="text-3xl font-bold text-ink">
                  {formatCents(tier.pricePerUnitCents)}
                </span>
                <span className="text-sm text-ink-faint"> /unidad/mes</span>
              </div>
              <p className="text-xs text-ink-faint mb-1">
                Mínimo {formatPrice(tier.minMonthlyCents)}/mes por despacho
              </p>
              <p className="text-xs text-ink-faint mb-5">
                {estimate.minimumApplies
                  ? `Con tus unidades mandaría el mínimo, hasta las ${breakEvenUnits(tier.key) + FREE_UNITS}`
                  : `Contigo hoy: ${formatPrice(estimate.totalCents)}/mes`}
              </p>

              <ul className="space-y-2 mb-5 text-sm text-ink-soft flex-1">
                {tier.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <span className="text-brand mt-0.5">✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <button
                onClick={() => action(tier)}
                disabled={pending || isCurrent}
                className={`w-full text-sm font-medium px-4 py-2 rounded ${
                  isCurrent
                    ? 'bg-(--glass-border) text-ink-faint cursor-not-allowed'
                    : 'bg-brand hover:bg-brand-soft disabled:opacity-50 text-white'
                }`}
              >
                {isBusy ? '…' : cta}
              </button>
            </div>
          )
        })}
      </div>
    </>
  )
}
