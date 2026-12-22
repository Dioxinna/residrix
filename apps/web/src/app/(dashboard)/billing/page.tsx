import { FEATURE_LABEL, FEATURE_MIN_TIER, TIER_NAME, type FeatureKey } from '@/lib/features'
import { TIERS, TIER_ORDER, type TierKey } from '@/lib/stripe'
import { FREE_UNITS, breakEvenUnits, formatPrice, priceBreakdown, takeRate } from '@/lib/billing/price'
import { countBillable } from '@/lib/billing/count'
import { formatCents } from '@/lib/rentals'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { PortalButton } from './_components/PortalButton'
import { TierCards } from './_components/TierCards'
import { UsagePanel } from './_components/UsagePanel'
import { aiUsageSummary } from '@/lib/ai/usage'

function isFeatureKey(value: string | undefined): value is FeatureKey {
  return !!value && value in FEATURE_LABEL
}

const STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  active: { label: 'Activa', tone: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10' },
  trialing: { label: 'En prueba', tone: 'text-brand bg-violet-500/10' },
  past_due: { label: 'Pago pendiente', tone: 'text-amber-700 dark:text-amber-300 bg-amber-500/10' },
  canceled: { label: 'Cancelada', tone: 'text-ink-faint bg-(--glass-border)' },
  incomplete: { label: 'Incompleta', tone: 'text-amber-700 dark:text-amber-300 bg-amber-500/10' },
  incomplete_expired: { label: 'Expirada', tone: 'text-ink-faint bg-(--glass-border)' },
  unpaid: { label: 'Impagada', tone: 'text-red-600 dark:text-red-400 bg-red-500/10' },
  paused: { label: 'Pausada', tone: 'text-ink-faint bg-(--glass-border)' },
}

interface PageProps {
  searchParams: Promise<{ status?: string; upgrade?: string }>
}

export const metadata = { title: 'Facturación · Residrix' }

export default async function BillingPage({ searchParams }: PageProps) {
  const params = await searchParams
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, firm_id')
    .eq('id', user.id)
    .single()
  if (!profile || profile.role !== 'admin' || !profile.firm_id) {
    return (
      <div className="px-6 py-10">
        <p className="text-ink-soft text-sm">Esta página es solo para administradores.</p>
      </div>
    )
  }

  const { data: firm } = await supabase
    .from('firms')
    .select('plan, subscription_status, subscription_quantity, current_period_end, stripe_customer_id')
    .eq('id', profile.firm_id)
    .single()

  const counts = await countBillable(supabase, profile.firm_id)
  // El consumo de IA estaba en la pantalla del asistente, que era donde menos
  // falta hacía: uno va a mirar lo que gasta aquí.
  const resumenIA = await aiUsageSummary(supabase)

  const status = firm?.subscription_status ?? null
  const isActive = status === 'active' || status === 'trialing'
  const currentTier = (firm?.plan ?? 'base') as TierKey
  // Las unidades que cubre la suscripción: las facturadas más el tramo gratis.
  const covered = isActive ? (firm?.subscription_quantity ?? 0) + FREE_UNITS : FREE_UNITS
  const desfase = counts.units - covered
  const estimate = priceBreakdown({
    tier: currentTier,
    units: counts.units,
    rentals: counts.rentals,
  })
  const tasa = takeRate(estimate.totalCents, counts.units)
  const periodEnd = firm?.current_period_end
    ? new Date(firm.current_period_end).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
    : null

  const statusBadge = status ? STATUS_LABEL[status] : null
  const upgradeFeature = isFeatureKey(params.upgrade) ? params.upgrade : null

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-semibold text-ink mb-1">Facturación</h1>
      <p className="text-sm text-ink-soft mb-8">
        Pagas por unidad gestionada —vivienda o local—, igual que tú facturas a la comunidad.
        Las primeras {FREE_UNITS} son gratis.
      </p>

      {upgradeFeature && (
        <div className="bg-violet-500/10 border border-violet-500/30 rounded-lg px-4 py-3 mb-6 text-sm text-brand">
          <strong className="text-ink">{FEATURE_LABEL[upgradeFeature]}</strong> está incluida en el plan{' '}
          <strong className="text-ink">{TIER_NAME[FEATURE_MIN_TIER[upgradeFeature]]}</strong>. Súbete para usarla.
        </div>
      )}
      {params.status === 'success' && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-4 py-3 mb-6 text-sm text-emerald-700 dark:text-emerald-300">
          Pago completado. Si los datos no aparecen aún, recarga en unos segundos.
        </div>
      )}
      {params.status === 'cancel' && (
        <div className="bg-surface border border-(--glass-border) rounded-lg px-4 py-3 mb-6 text-sm text-ink-soft">
          Has cancelado el pago. Puedes retomarlo cuando quieras.
        </div>
      )}

      <section className="bg-surface border border-(--glass-border) rounded-xl p-6 mb-8">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-xs text-ink-faint uppercase tracking-wide mb-1">Estado actual</p>
            <div className="flex items-center gap-3">
              {statusBadge ? (
                <span className={`text-xs font-semibold px-2 py-0.5 rounded ${statusBadge.tone}`}>
                  {statusBadge.label}
                </span>
              ) : (
                <span className="text-xs font-semibold px-2 py-0.5 rounded text-ink-soft bg-(--glass-border)">
                  Sin suscripción
                </span>
              )}
              {isActive && (
                <span className="text-sm text-ink font-medium">
                  Plan {TIERS[currentTier].name}
                </span>
              )}
              {periodEnd && isActive && (
                <span className="text-xs text-ink-faint">· Próxima factura {periodEnd}</span>
              )}
            </div>
          </div>
          {firm?.stripe_customer_id && <PortalButton />}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-(--glass-border)">
          <Stat label="Comunidades" value={`${counts.communities}`} />
          <Stat label="Unidades declaradas" value={`${counts.units}`} />
          <Stat label="Pisos en alquiler" value={`${counts.rentals}`} />
          <Stat
            label={isActive ? 'Unidades cubiertas' : 'Gratis hasta'}
            value={`${covered}`}
            tone={desfase > 0 ? 'text-amber-600 dark:text-amber-400' : undefined}
          />
        </div>

        {desfase > 0 && (
          <p className="mt-4 text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
            Tienes {desfase} unidad{desfase === 1 ? '' : 'es'} por encima de lo que cubre tu
            suscripción.{' '}
            {isActive
              ? 'Ajusta la cantidad desde el portal para que la próxima factura cuadre.'
              : 'Suscríbete para seguir con todas.'}
          </p>
        )}
      </section>

      <section className="bg-surface border border-(--glass-border) rounded-xl p-6 mb-8">
        <p className="text-xs text-ink-faint uppercase tracking-wide mb-4">
          Lo que facturaría el plan {TIERS[currentTier].name} con lo que tienes hoy
        </p>

        <dl className="space-y-2 text-sm">
          <Line
            label={`${Math.max(0, counts.units - FREE_UNITS)} unidades × ${formatCents(TIERS[currentTier].pricePerUnitCents)}`}
            value={formatCents(estimate.unitsCents)}
          />
          {counts.rentals > 0 && (
            <Line
              label={`${counts.rentals} piso${counts.rentals === 1 ? '' : 's'} en alquiler × 2,00 €`}
              value={formatCents(estimate.rentalsCents)}
            />
          )}
          {estimate.minimumApplies && (
            <Line
              label={`Mínimo del plan (${formatPrice(TIERS[currentTier].minMonthlyCents)}/mes)`}
              value={`+ ${formatCents(estimate.minimumTopUpCents)}`}
            />
          )}
          <div className="flex items-baseline justify-between pt-2 border-t border-(--glass-border)">
            <dt className="text-ink font-medium">Total al mes</dt>
            <dd className="text-ink text-lg font-semibold tabular-nums">
              {formatCents(estimate.totalCents)}
            </dd>
          </div>
        </dl>

        {!isActive && counts.units <= FREE_UNITS && counts.rentals === 0 ? (
          <p className="text-xs text-ink-faint mt-4">
            Con {counts.units} unidad{counts.units === 1 ? '' : 'es'} no necesitas plan:
            Residrix es gratis hasta {FREE_UNITS}. Esto es lo que costaría si te suscribes
            por lo que trae el plan.
          </p>
        ) : estimate.minimumApplies ? (
          <p className="text-xs text-ink-faint mt-4">
            El mínimo del plan deja de aplicarse a partir de{' '}
            {breakEvenUnits(currentTier) + FREE_UNITS} unidades.
          </p>
        ) : tasa !== null ? (
          <p className="text-xs text-ink-faint mt-4">
            Son el {(tasa * 100).toFixed(1)} % de lo que facturas por esas unidades, contando
            6 €/vivienda al mes.
          </p>
        ) : null}
      </section>

      <UsagePanel resumen={resumenIA} />

      <h2 className="text-ink font-semibold text-lg mb-1">
        {isActive ? 'Cambia de plan' : 'Elige un plan'}
      </h2>
      <p className="text-sm text-ink-faint mb-4">
        Todos los planes se cobran por unidad, con un mínimo por despacho. Sin permanencia.
      </p>

      <TierCards
        tiers={TIER_ORDER.map((k) => TIERS[k])}
        currentTier={isActive ? currentTier : null}
        units={counts.units}
        rentals={counts.rentals}
      />

      <p className="mt-8 text-xs text-ink-faint">
        Pagos seguros con Stripe. Puedes cancelar o cambiar de plan en cualquier momento desde el
        portal de cliente.
      </p>
    </div>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="text-ink tabular-nums">{value}</dd>
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div>
      <p className="text-xs text-ink-faint mb-1">{label}</p>
      <p className={`text-lg font-semibold ${tone ?? 'text-ink'}`}>{value}</p>
    </div>
  )
}
