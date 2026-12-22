import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import { ChevronRight, ClipboardList, Plus } from 'lucide-react'
import type { IncidenceCategory, IncidenceStatus, IncidenceUrgency } from '@residrix/types'
import { requireResident } from '@/lib/auth/role'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { EmptyState } from '@/components/ui/EmptyState'
import { StatusBadge, UrgencyBadge } from '@/components/ui/badges'
import { formatReference } from '@/lib/intake/format'

// Sin fecha no inventamos "hace unos segundos": la fila lo dice con un guion.
function since(date: string | null): string {
  if (!date) return '—'
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: es })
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

interface IncidenceItem {
  id: string
  reference: number
  title: string
  category: string
  urgency: string
  status: string
  created_at: string | null
}

export const metadata = { title: 'Mis avisos · Residrix' }

export default async function MisIncidenciasPage() {
  const { userId } = await requireResident()
  const supabase = await createSupabaseServerClient()

  const { data } = await supabase
    .from('incidences')
    .select('id,reference,title,category,urgency,status,created_at')
    .eq('reported_by', userId)
    .order('created_at', { ascending: false })

  const incidences = (data ?? []) as IncidenceItem[]

  return (
    <div className="p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <div>
          <h1 className="text-2xl font-bold text-ink">Mis incidencias</h1>
          <p className="text-ink-soft text-sm mt-1">
            {incidences.length} reportada{incidences.length === 1 ? '' : 's'}
          </p>
        </div>
        <Link
          href="/vecino/incidencias/nueva"
          className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium bg-brand hover:bg-brand-soft text-white"
        >
          <Plus size={16} strokeWidth={2} />
          Nueva incidencia
        </Link>
      </div>

      <div className="mt-8">
        {incidences.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Sin incidencias"
            description="Aún no has reportado ninguna incidencia. Cuando lo hagas, podrás seguir aquí su estado y la respuesta del administrador."
            action={{ type: 'link', href: '/vecino/incidencias/nueva', label: 'Reportar incidencia' }}
          />
        ) : (
          <div className="space-y-3">
            {incidences.map((inc) => (
              <Link
                key={inc.id}
                href={`/vecino/incidencias/${inc.id}`}
                className="group block bg-surface border border-(--glass-border) rounded-xl p-4 transition-colors hover:border-brand/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-ink font-semibold text-sm leading-snug line-clamp-2 transition-colors group-hover:text-brand">
                      <span className="text-ink-faint font-normal tabular-nums">
                        {formatReference(inc.reference)}
                      </span>{' '}
                      {inc.title}
                    </h3>
                    <p className="text-ink-faint text-xs mt-1">
                      {categoryLabels[inc.category as IncidenceCategory] ?? inc.category}
                    </p>
                  </div>
                  <UrgencyBadge urgency={inc.urgency as IncidenceUrgency} className="shrink-0" />
                </div>

                <div className="flex items-center justify-between gap-3 mt-3">
                  <StatusBadge status={inc.status as IncidenceStatus} />
                  <span className="flex items-center gap-1 text-ink-faint text-xs">
                    {since(inc.created_at)}
                    <ChevronRight size={14} strokeWidth={1.75} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
