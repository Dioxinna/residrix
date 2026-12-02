import { createSupabaseServerClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { StatusBadge, UrgencyBadge } from '@/components/ui/badges'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import type { IncidenceStatus, IncidenceUrgency, IncidenceCategory } from '@residrix/types'
import { formatReference, referenceFromQuery } from '@/lib/intake/format'
import type { IncidenceScope } from '@/lib/rentals'
import { IncidenciasFilters } from './_components/IncidenciasFilters'
import { ViewToggle } from './_components/ViewToggle'
import { GroupCard, type GroupedIncidence } from './_components/GroupCard'
import { firmHasFeature } from '@/lib/auth/feature-gate'
import { FeatureLock } from '@/components/feature-gate/FeatureLock'
import { groupByAiKey } from '@/lib/ai/group'
import { PROVIDER_LABEL } from '@/lib/ai/types'

// Sin fecha no inventamos "hace unos segundos": la celda lo dice con un guion.
function since(date: string | null): string {
  if (!date) return '—'
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: es })
}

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

const categoryLabels: Record<IncidenceCategory, string> = {
  plumbing:    'Fontanería',
  electricity: 'Electricidad',
  cleaning:    'Limpieza',
  elevator:    'Ascensor',
  structure:   'Estructura',
  access:      'Acceso',
  noise:       'Ruido',
  other:       'Otros',
}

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

  const { data: incidences } = await query

  return (
    <div className="p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Incidencias</h1>
          <p className="text-ink-soft text-sm mt-1">{incidences?.length ?? 0} resultado{incidences?.length !== 1 ? 's' : ''}</p>
        </div>
      </div>

      <div className="mb-4">
        <ViewToggle vista="lista" aiAllowed={await firmHasFeature('ai_assistant')} />
      </div>

      <IncidenciasFilters />

      <div className="bg-surface border border-(--glass-border) rounded-xl overflow-x-auto mt-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-(--glass-border) text-ink-soft text-xs uppercase tracking-wide">
              <th className="px-6 py-3 text-left">Título</th>
              <th className="px-6 py-3 text-left hidden md:table-cell">Comunidad</th>
              <th className="px-6 py-3 text-left hidden lg:table-cell">Categoría</th>
              <th className="px-6 py-3 text-left">Urgencia</th>
              <th className="px-6 py-3 text-left">Estado</th>
              <th className="px-6 py-3 text-left hidden md:table-cell">Fecha</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--glass-border)">
            {(!incidences || incidences.length === 0) && (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-ink-faint">
                  No se encontraron incidencias
                </td>
              </tr>
            )}
            {incidences?.map((inc) => (
              <tr key={inc.id} className="hover:bg-(--glass-border) transition-colors">
                <td className="px-6 py-4">
                  <Link href={`/incidencias/${inc.id}`} className="text-ink hover:text-brand font-medium transition-colors line-clamp-1">
                    <span className="text-ink-faint font-normal tabular-nums">
                      {formatReference(inc.reference)}
                    </span>{' '}
                    {inc.title}
                  </Link>
                  {inc.scope === 'rental' && (
                    <span className="ml-2 text-[10px] uppercase tracking-wide font-bold text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5 rounded align-middle">
                      Alquiler
                    </span>
                  )}
                  <p className="text-ink-faint text-xs mt-0.5">
                    {(inc.profiles as { full_name: string } | null)?.full_name ?? 'Usuario eliminado'}
                  </p>
                </td>
                <td className="px-6 py-4 text-ink-soft hidden md:table-cell">
                  {(inc.communities as { name: string } | null)?.name ?? '—'}
                </td>
                <td className="px-6 py-4 text-ink-soft hidden lg:table-cell">
                  {categoryLabels[inc.category as IncidenceCategory]}
                </td>
                <td className="px-6 py-4">
                  <UrgencyBadge urgency={inc.urgency as IncidenceUrgency} />
                </td>
                <td className="px-6 py-4">
                  <StatusBadge status={inc.status as IncidenceStatus} />
                </td>
                <td className="px-6 py-4 text-ink-faint text-xs hidden md:table-cell">
                  {since(inc.created_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
