import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'

type Service = SupabaseClient<Database>

export type AIUsageKind = 'triage' | 'classify' | 'transcribe' | 'meeting_summary'

export const USAGE_LABEL: Record<AIUsageKind, string> = {
  triage: 'Triaje de entrada',
  classify: 'Clasificación de incidencias',
  transcribe: 'Transcripción de audio',
  meeting_summary: 'Actas de junta',
}

export interface AIUsageEvent {
  /** Null cuando el remitente todavía no está vinculado a ningún despacho. */
  firmId: string | null
  kind: AIUsageKind
  provider: string
  model?: string | null
  ok?: boolean
}

/**
 * Deja constancia de cada llamada a un proveedor de IA. Cuenta llamadas,
 * no euros: para dar un importe haría falta que los proveedores
 * devolvieran los tokens de cada respuesta, y eso cambia la interfaz de
 * AIProvider entera.
 *
 * No lanza nunca. Un contador que se rompe no puede llevarse por delante
 * la incidencia que estaba registrando.
 */
export async function recordAIUsage(evento: AIUsageEvent, supabase: Service): Promise<void> {
  try {
    const { error } = await supabase.from('ai_usage').insert({
      firm_id: evento.firmId,
      kind: evento.kind,
      provider: evento.provider,
      model: evento.model ?? null,
      ok: evento.ok ?? true,
    })
    if (error) console.warn('[ai/usage] no se pudo registrar:', error.message)
  } catch (err) {
    console.warn('[ai/usage] no se pudo registrar:', err)
  }
}

export interface AIUsageSummary {
  mes: number
  total: number
  fallidas: number
  porTipo: Array<{ kind: AIUsageKind; n: number }>
  desde: string
}

/**
 * Resumen del mes en curso para enseñarlo en el panel. Lee con el cliente
 * que se le pase: con sesión, RLS ya limita a la firma propia.
 */
export async function aiUsageSummary(supabase: Service): Promise<AIUsageSummary> {
  const ahora = new Date()
  const desde = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), 1))

  const { data } = await supabase
    .from('ai_usage')
    .select('kind, ok, created_at')
    .gte('created_at', desde.toISOString())
    .limit(10000)

  const filas = data ?? []
  const cuenta = new Map<AIUsageKind, number>()
  let fallidas = 0

  for (const fila of filas) {
    const kind = fila.kind as AIUsageKind
    cuenta.set(kind, (cuenta.get(kind) ?? 0) + 1)
    if (!fila.ok) fallidas++
  }

  return {
    mes: ahora.getUTCMonth() + 1,
    total: filas.length,
    fallidas,
    porTipo: [...cuenta.entries()]
      .map(([kind, n]) => ({ kind, n }))
      .sort((a, b) => b.n - a.n),
    desde: desde.toISOString(),
  }
}
