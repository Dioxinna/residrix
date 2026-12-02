import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import { CheckCircle2, ChevronRight, Megaphone, Plus } from 'lucide-react'
import type { IncidenceCategory, IncidenceStatus, IncidenceUrgency } from '@residrix/types'
import { requireResident } from '@/lib/auth/role'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { EmptyState } from '@/components/ui/EmptyState'
import { StatusBadge, UrgencyBadge } from '@/components/ui/badges'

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

// Tintes temáticos: el texto usa -700 en claro y -300 en oscuro para
// mantener el contraste AA sobre ambas bases.
const severityStyles: Record<string, { label: string; tag: string; bar: string }> = {
  info: {
    label: 'Información',
    tag: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30',
    bar: 'bg-violet-500',
  },
  warning: {
    label: 'Aviso',
    tag: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
    bar: 'bg-amber-500',
  },
  urgent: {
    label: 'Urgente',
    tag: 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30',
    bar: 'bg-red-500',
  },
}

interface IncidenceItem {
  id: string
  title: string
  category: string
  urgency: string
  status: string
  created_at: string | null
}

function since(date: string | null): string {
  // Sin fecha no inventamos "hace unos segundos": la fila lo dice con un guion.
  if (!date) return '—'
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: es })
}

function IncidenceCard({ incidence }: { incidence: IncidenceItem }) {
  return (
    <Link
      href={`/vecino/incidencias/${incidence.id}`}
      className="group block bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl p-4 transition-colors hover:border-brand/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-ink font-semibold text-sm leading-snug line-clamp-2 transition-colors group-hover:text-brand">
            {incidence.title}
          </h3>
          <p className="text-ink-faint text-xs mt-1">
            {categoryLabels[incidence.category as IncidenceCategory] ?? incidence.category}
          </p>
        </div>
        <UrgencyBadge urgency={incidence.urgency as IncidenceUrgency} className="flex-shrink-0" />
      </div>

      <div className="flex items-center justify-between gap-3 mt-3">
        <StatusBadge status={incidence.status as IncidenceStatus} />
        <span className="flex items-center gap-1 text-ink-faint text-xs">
          {since(incidence.created_at)}
          <ChevronRight size={14} strokeWidth={1.75} />
        </span>
      </div>
    </Link>
  )
}

export default async function VecinoHomePage() {
  const { communityId, fullName, tenancy, userId } = await requireResident()
  const supabase = await createSupabaseServerClient()

  // El inquilino de un piso que no está en ninguna comunidad nuestra no
  // tiene comunicados ni incidencias de edificio: lo suyo son las de su
  // vivienda, que ve por ser quien las reportó.
  const [announcementsRes, incidencesRes] = await Promise.all([
    communityId
      ? supabase
          .from('announcements')
          .select('id,title,body,severity,created_at')
          .eq('community_id', communityId)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
    communityId
      ? supabase
          .from('incidences')
          .select('id,title,category,urgency,status,created_at')
          .eq('community_id', communityId)
          .order('created_at', { ascending: false })
      : supabase
          .from('incidences')
          .select('id,title,category,urgency,status,created_at')
          .eq('reported_by', userId)
          .order('created_at', { ascending: false }),
  ])

  const announcements = announcementsRes.data ?? []
  const incidences = (incidencesRes.data ?? []) as IncidenceItem[]
  const firstName = fullName.trim().split(' ')[0]

  return (
    <div className="p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <div>
          <h1 className="text-2xl font-bold text-ink">
            {firstName ? `Hola, ${firstName}` : 'Tu comunidad'}
          </h1>
          <p className="text-ink-soft text-sm mt-1">
            {tenancy && !communityId
              ? 'Actividad reciente de tu vivienda'
              : 'Actividad reciente de tu comunidad'}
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

      {tenancy && (
        <section className="mt-6 bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl px-5 py-4">
          <h2 className="text-ink-soft text-xs uppercase tracking-wide font-semibold mb-2">
            Tu vivienda
          </h2>
          <p className="text-ink text-sm font-medium">{tenancy.unitNumber}</p>
          <p className="text-ink-faint text-xs mt-0.5">
            {tenancy.communityName ?? tenancy.address ?? 'Alquiler gestionado por tu administración'}
          </p>
        </section>
      )}

      {/* Un piso fuera de nuestras comunidades no tiene comunicados de
          edificio que enseñar. */}
      {communityId && (
      <section className="mt-8">
        <h2 className="text-ink-soft text-xs uppercase tracking-wide font-semibold mb-3">Comunicados</h2>
        {announcements.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="Sin comunicados"
            description="Aquí verás los avisos que publique tu administrador: cortes de agua, juntas, obras o recordatorios."
          />
        ) : (
          <div className="space-y-3">
            {announcements.map((ann) => {
              const styles = severityStyles[ann.severity ?? 'info'] ?? severityStyles.info
              return (
                <article
                  key={ann.id}
                  className="relative bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl overflow-hidden"
                >
                  <div className={`absolute left-0 top-0 bottom-0 w-1 ${styles.bar}`} />
                  <div className="pl-5 pr-4 py-4">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className={`inline-block text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded border ${styles.tag}`}>
                        {styles.label}
                      </span>
                      <span className="text-ink-faint text-xs">{since(ann.created_at)}</span>
                    </div>
                    <h3 className="text-ink font-semibold text-base">{ann.title}</h3>
                    <p className="text-ink-soft text-sm mt-1 leading-relaxed whitespace-pre-wrap">{ann.body}</p>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
      )}

      <section className="mt-8">
        <h2 className="text-ink-soft text-xs uppercase tracking-wide font-semibold mb-3">
          {communityId ? 'Incidencias de la comunidad' : 'Incidencias de tu vivienda'}
        </h2>
        {incidences.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="Todo en orden"
            description="No hay incidencias registradas en tu comunidad. Si detectas una avería o un problema en zonas comunes, repórtala y el administrador la recibirá al instante."
            action={{ type: 'link', href: '/vecino/incidencias/nueva', label: 'Reportar incidencia' }}
          />
        ) : (
          <div className="space-y-3">
            {incidences.map((inc) => (
              <IncidenceCard key={inc.id} incidence={inc} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
