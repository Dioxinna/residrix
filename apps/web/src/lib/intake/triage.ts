import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { resolveAIProvider } from '@/lib/ai'
import { aiEnabledForFirm } from '@/lib/ai/gate'
import type { TriageOutput, OpenForTriage } from '@/lib/ai/types'
import { checkRateLimit } from '@/lib/ratelimit'
import { recordAIUsage } from '@/lib/ai/usage'

type Service = SupabaseClient<Database>

/**
 * Triar en la bandeja significa llamar a la IA ANTES de saber de quién es
 * el mensaje, así que cualquiera que tenga el número puede provocar
 * llamadas de pago. No hay forma de evitarlo y seguir criando la bandeja,
 * pero sí de acotarlo: diez por número y día.
 */
const TOPE_DIARIO = {
  requests: 10,
  window: '24 h',
  prefix: 'intake-triage',
} as const

export interface TriageContext {
  /** Teléfono o correo del remitente, para el tope diario. */
  identifier: string
  text: string
  abiertas: OpenForTriage[]
  /** Null mientras el remitente no esté vinculado: no hay despacho al que cobrarle. */
  firmId: string | null
}

/**
 * Devuelve null —«no se evaluó»— en vez de lanzar, y quien llama decide:
 * sin veredicto manda la regla determinista de 24 h, que es como se
 * comportaba todo antes de esto.
 */
export async function triageIfPossible(
  ctx: TriageContext,
  supabase: Service,
): Promise<TriageOutput | null> {
  if (!ctx.text.trim()) return null

  if (ctx.firmId) {
    const puerta = await aiEnabledForFirm(ctx.firmId, supabase)
    if (!puerta.enabled) return null
  }

  const tope = await checkRateLimit(TOPE_DIARIO, ctx.identifier)
  if (!tope.success) {
    console.warn(`[intake/triage] tope diario alcanzado por ${ctx.identifier}`)
    return null
  }

  const provider = resolveAIProvider()
  if (!provider) return null

  try {
    const salida = await provider.triageMessage({ text: ctx.text, abiertas: ctx.abiertas })
    await recordAIUsage(
      { firmId: ctx.firmId, kind: 'triage', provider: provider.name },
      supabase,
    )
    return salida
  } catch (err) {
    console.error(`[intake/triage] ${provider.name} falló:`, err)
    // También se apunta lo que falla: una racha de errores es justo lo que
    // uno quiere ver en el contador, no que desaparezca.
    await recordAIUsage(
      { firmId: ctx.firmId, kind: 'triage', provider: provider.name, ok: false },
      supabase,
    )
    return null
  }
}
