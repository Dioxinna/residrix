import { createSupabaseServerClient, createSupabaseServiceClient } from '@/lib/supabase/server'
import { requireStripe, TIERS, tierForPriceId, type TierKey } from '@/lib/stripe'
import { checkTierPrice } from '@/lib/billing/verify'

export const runtime = 'nodejs'

interface Body {
  tier?: TierKey
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, firm_id')
    .eq('id', user.id)
    .single()
  if (!profile || profile.role !== 'admin' || !profile.firm_id) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  let body: Body
  try {
    body = (await request.json()) as Body
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const tierKey = body.tier
  if (!tierKey || !TIERS[tierKey]) {
    return Response.json({ error: 'Tier desconocido' }, { status: 400 })
  }
  const tier = TIERS[tierKey]
  if (!tier.priceId) {
    return Response.json(
      { error: `STRIPE_PRICE_ID_${tierKey.toUpperCase()} no configurado` },
      { status: 500 },
    )
  }

  const service = createSupabaseServiceClient()
  const { data: firm } = await service
    .from('firms')
    .select('stripe_subscription_id')
    .eq('id', profile.firm_id)
    .single()

  if (!firm?.stripe_subscription_id) {
    return Response.json({ error: 'Sin suscripción activa; usa checkout primero' }, { status: 400 })
  }

  const stripe = requireStripe()
  let subscription
  try {
    subscription = await stripe.subscriptions.retrieve(firm.stripe_subscription_id)
  } catch (err) {
    if ((err as { code?: string })?.code === 'resource_missing') {
      await service
        .from('firms')
        .update({
          stripe_customer_id: null,
          stripe_subscription_id: null,
          subscription_status: null,
          subscription_quantity: null,
          current_period_end: null,
        })
        .eq('id', profile.firm_id)
      return Response.json(
        { error: 'Tu suscripción Stripe ya no existe (cambio de cuenta/modo). Vuelve a /billing y pulsa Suscribirse.' },
        { status: 409 },
      )
    }
    throw err
  }
  // La factura puede llevar una segunda línea con los pisos de alquiler, así
  // que hay que cambiar el item del plan y no el primero que venga.
  const currentItem =
    subscription.items.data.find((i) => tierForPriceId(i.price.id)) ??
    subscription.items.data[0]
  if (!currentItem) {
    return Response.json({ error: 'Suscripción sin items' }, { status: 500 })
  }

  if (currentItem.price.id === tier.priceId) {
    return Response.json({ ok: true, unchanged: true })
  }

  const desajuste = checkTierPrice(
    await stripe.prices.retrieve(tier.priceId, { expand: ['tiers'] }),
    tier,
  )
  if (desajuste) {
    console.error('[billing] precio desalineado:', desajuste.message)
    return Response.json({ error: desajuste.message }, { status: 500 })
  }

  await stripe.subscriptions.update(subscription.id, {
    items: [{ id: currentItem.id, price: tier.priceId }],
    proration_behavior: 'always_invoice',
    metadata: { ...subscription.metadata, tier: tierKey },
  })

  // El webhook customer.subscription.updated sincronizará firms.plan,
  // pero adelantamos el cambio para feedback inmediato en la UI.
  await service.from('firms').update({ plan: tierKey }).eq('id', profile.firm_id)

  return Response.json({ ok: true })
}
