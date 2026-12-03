import { timingSafeEqual } from 'node:crypto'
import { createSupabaseServiceClient, createSupabaseServerClient } from '@/lib/supabase/server'
import { resolveAIProvider, type AIClassifyOutput } from '@/lib/ai'
import { aiEnabledForFirm } from '@/lib/ai/gate'
import { recordAIUsage } from '@/lib/ai/usage'
import { autoDispatchIfCritical } from '@/lib/providers/dispatch'

export const runtime = 'nodejs'

/**
 * Dos llamantes legítimos, y ninguno era comprobado hasta ahora: cualquiera
 * que adivinara un UUID disparaba una llamada de pago al proveedor de IA y
 * sobrescribía urgencia, categoría y estado de una incidencia ajena.
 *
 *   - El formulario del vecino, web o móvil: vale su sesión.
 *   - La captura entrante, que no tiene sesión: vale el secreto compartido,
 *     igual que /api/cron/monthly-reports con CRON_SECRET.
 */
async function callerIsAllowed(request: Request): Promise<boolean> {
  const secret = process.env.INTERNAL_API_SECRET
  const auth = request.headers.get('authorization') ?? ''
  if (secret && auth) {
    const a = Buffer.from(auth)
    const b = Buffer.from(`Bearer ${secret}`)
    if (a.length === b.length && timingSafeEqual(a, b)) return true
  }

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  return !!user
}

export async function POST(request: Request) {
  if (!(await callerIsAllowed(request))) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: { incidenceId: string; description: string; photoUrl?: string }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { incidenceId, description } = body
  if (!incidenceId || !description) {
    return Response.json(
      { error: 'incidenceId and description are required' },
      { status: 400 },
    )
  }

  const supabase = createSupabaseServiceClient()

  const { data: incidence, error: incErr } = await supabase
    .from('incidences')
    .select('id, community_id, communities!inner(firm_id)')
    .eq('id', incidenceId)
    .single()
  if (incErr || !incidence) {
    return Response.json({ error: 'Incidence not found' }, { status: 404 })
  }
  const firmId = (incidence.communities as { firm_id: string }).firm_id

  const puerta = await aiEnabledForFirm(firmId, supabase)
  if (!puerta.enabled) {
    return Response.json({ skipped: true, reason: puerta.reason })
  }

  const provider = resolveAIProvider()
  if (!provider) {
    console.error('[classify-incidence] no AI provider configured')
    return Response.json({ error: 'No AI provider configured' }, { status: 503 })
  }

  let result: AIClassifyOutput
  try {
    result = await provider.classifyIncidence({ description })
    await recordAIUsage({ firmId, kind: 'classify', provider: provider.name }, supabase)
  } catch (err) {
    console.error(`[classify-incidence] ${provider.name} failed:`, err)
    await recordAIUsage(
      { firmId, kind: 'classify', provider: provider.name, ok: false },
      supabase,
    )
    return Response.json({ error: 'AI classification failed' }, { status: 502 })
  }

  const { error: updateError } = await supabase
    .from('incidences')
    .update({
      urgency: result.urgency,
      category: result.category,
      ai_summary: result.summary || null,
      ai_response: result.suggested_response || null,
      ai_group_key: sanitizeSlug(result.group_key),
      ai_suggested_provider: result.suggested_provider ?? null,
      status: result.urgency === 'critical' ? 'in_progress' : 'open',
    })
    .eq('id', incidenceId)

  if (updateError) {
    console.error('[classify-incidence] supabase update failed:', updateError)
    return Response.json({ error: 'Failed to update incidence' }, { status: 500 })
  }

  // El aviso automático al proveedor cuelga de aquí y solo de aquí: este es
  // el único sitio donde «crítica» la decide el modelo. Marcarla a mano, una
  // o treinta en lote, no manda nada, porque entonces hay alguien delante
  // con el botón. Apagado por defecto; lo comprueba autoDispatchIfCritical.
  let avisoProveedor: { enviado: boolean; proveedor?: string; motivo?: string } | undefined
  if (result.urgency === 'critical') {
    const parte = await autoDispatchIfCritical(supabase, incidenceId, firmId)
    if (parte) {
      avisoProveedor = parte.ok
        ? { enviado: true, proveedor: parte.providerName }
        : { enviado: false, motivo: parte.reason }
    }
  }

  return Response.json({ ...result, provider: provider.name, avisoProveedor })
}

function sanitizeSlug(value: string | null | undefined): string | null {
  if (!value) return null
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
  return slug || null
}
