import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { tierIncludes } from '@/lib/features'
import type { TierKey } from '@/lib/stripe'

/**
 * Si un despacho puede gastar llamadas de IA. Vivía dentro de
 * /api/ai/classify-incidence, pero el triaje de la bandeja necesita la
 * misma regla sin tener ninguna incidencia delante, y dos copias de esto
 * acaban divergiendo.
 *
 * Una suscripción caída baja a «base» aunque el plan contratado fuera otro.
 * El toggle por firma solo cuenta cuando es false explícito: null o
 * undefined es «activado», que es como se comportan las firmas antiguas.
 */
export interface AIGateResult {
  enabled: boolean
  /** Por qué no, cuando no. La ruta de clasificación se lo devuelve al cliente. */
  reason: 'ok' | 'toggle_off' | 'tier_insufficient'
}

export async function aiEnabledForFirm(
  firmId: string,
  supabase: SupabaseClient<Database>,
): Promise<AIGateResult> {
  const { data: firm } = await supabase
    .from('firms')
    .select('plan, subscription_status, ai_assistant_enabled')
    .eq('id', firmId)
    .single()

  const status = firm?.subscription_status
  const isActive = status === 'active' || status === 'trialing'
  const tier = (isActive ? (firm?.plan ?? 'base') : 'base') as TierKey

  if (!tierIncludes(tier, 'ai_assistant')) return { enabled: false, reason: 'tier_insufficient' }
  if (firm?.ai_assistant_enabled === false) return { enabled: false, reason: 'toggle_off' }
  return { enabled: true, reason: 'ok' }
}
