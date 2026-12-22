import { createSupabaseServerClient } from '@/lib/supabase/server'
import type { IncidenceStatus, IncidenceUrgency, IncidenceCategory } from '@residrix/types'
import { referenceFromQuery } from '@/lib/intake/format'
import type { IncidenceScope } from '@/lib/rentals'
import { IncidenciasFilters } from './_components/IncidenciasFilters'
import { IncidencesTable, type IncidenceRow } from './_components/IncidencesTable'
import { ViewToggle } from './_components/ViewToggle'
import { GroupCard, type GroupedIncidence } from './_components/GroupCard'
import { firmHasFeature } from '@/lib/auth/feature-gate'
import { FeatureLock } from '@/components/feature-gate/FeatureLock'
import { groupByAiKey } from '@/lib/ai/group'
import { PROVIDER_LABEL } from '@/lib/ai/types'

interface PageProps {
  searchParams: Promise<{
    status?: IncidenceStatus
    urgency?: IncidenceUrgency
    category?: IncidenceCategory
    scope?: IncidenceScope
    q?: string
    /** «ia» agrupa las abiertas por patrón; cualquier otra cosa es la lista. */
    vista?: string
  }>
}

export const metadata = { title: 'Incidencias · Residrix' }

export default async function IncidenciasPage({ searchParams }: PageProps) {
  const filters = await searchParams
  const supabase = await createSupabaseServerClient()

  if (filters.vista === 'ia') return <VistaAgrupada />

  let query = supabase
    .from('incidences')
    .select('id, reference, title, status, urgency, category, scope, created_at, communities(name), profiles!reported_by(full_name)')
    .order('created_at', { ascending: false })

  if (filters.status)   query = query.eq('status', filters.status)
  if (filters.urgency)  query = query.eq('urgency', filters.urgency)
  if (filters.category) query = query.eq('category', filters.category)
  if (filters.scope)    query = query.eq('scope', filters.scope)
  if (filters.q) {
    // «#1041» o «1041» busca esa incidencia; cualquier otra cosa es texto.
    const referencia = referenceFromQuery(filters.q)
    query = referencia
      ? query.eq('reference', referencia)
      : query.ilike('title', `%${filters.q}%`)
  }

  // RLS ya limita las comunidades a las del despacho, que es justo la lista
  // de destinos válidos para mover una incidencia en lote.
  const [{ data: incidences }, { data: communities }] = await Promise.all([
    query,
    supabase.from('communities').select('id, name').order('name'),
  ])

  const rows: IncidenceRow[] = (incidences ?? []).map((inc) => ({
    id: inc.id,
    reference: inc.reference,
    title: inc.title,
    status: inc.status,
    urgency: inc.urgency,
    category: inc.category,
    scope: inc.scope,
    created_at: inc.created_at,
    communityName: (inc.communities as { name: string } | null)?.name ?? null,
    reporterName: (inc.profiles as { full_name: string } | null)?.full_name ?? null,
  }))

  return (
    <div className="p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Incidencias</h1>
          <p className="text-ink-soft text-sm mt-1">
            {rows.length} resultado{rows.length !== 1 ? 's' : ''} · marca varias para
            cambiarlas de una vez
          </p>
        </div>
      </div>

      <div className="mb-4">
        <ViewToggle vista="lista" aiAllowed={await firmHasFeature('ai_assistant')} />
      </div>

      <IncidenciasFilters />

      <IncidencesTable rows={rows} communities={communities ?? []} />
    </div>
  )
}

/**
 * Lo que antes era la sección «Asistente IA». Son las mismas incidencias
 * abiertas de la lista, agrupadas por el patrón que les ha visto la IA para
 * contestar a varias a la vez.
 */
async function VistaAgrupada() {
  const allowed = await firmHasFeature('ai_assistant')
  if (!allowed) {
    return (
      <FeatureLock
        feature="ai_assistant"
        description="Agrupa las incidencias abiertas por patrón, sugiere la respuesta y propone qué tipo de proveedor llamar."
      />
    )
  }

  const supabase = await createSupabaseServerClient()
  const { data: incidences } = await supabase
    .from('incidences')
    .select(
      'id, title, description, category, urgency, status, ai_summary, ai_response, ai_response_accepted_at, ai_group_key, ai_suggested_provider, created_at, communities!inner(id, name, firm_id), profiles!reported_by(full_name, unit_number)',
    )
    .in('status', ['open', 'in_progress'])
    .order('created_at', { ascending: false })

  const rows = (incidences ?? []) as GroupedIncidence[]
  const groups = groupByAiKey(rows)
  const pendientes = rows.filter((r) => r.ai_response && !r.ai_response_accepted_at).length

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Incidencias</h1>
        <p className="text-ink-soft text-sm mt-1">
          {rows.length} abierta{rows.length === 1 ? '' : 's'} en {groups.length} grupo
          {groups.length === 1 ? '' : 's'}
          {pendientes > 0 && (
            <span className="text-brand-soft">
              {' '}· {pendientes} respuesta{pendientes === 1 ? '' : 's'} pendiente
              {pendientes === 1 ? '' : 's'} de enviar
            </span>
          )}
        </p>
      </div>

      <ViewToggle vista="ia" aiAllowed />

      <div className="mt-4 space-y-4">
        {groups.length === 0 && (
          <div className="bg-surface border border-(--glass-border) rounded-xl px-6 py-16 text-center">
            <p className="text-ink-soft text-sm">No hay incidencias abiertas que revisar.</p>
          </div>
        )}
        {groups.map((group) => (
          <GroupCard key={group.key ?? 'no-group'} groupKey={group.key} incidences={group.items} />
        ))}
      </div>

      <p className="text-xs text-ink-faint mt-10">
        Tipos de proveedor sugeridos: {Object.values(PROVIDER_LABEL).join(', ')}.
      </p>
    </div>
  )
}
