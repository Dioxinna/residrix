import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { requireResident } from '@/lib/auth/role'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { StatusBadge, UrgencyBadge } from '@/components/ui/badges'
import type { IncidenceCategory, IncidenceStatus, IncidenceUrgency } from '@residrix/types'
import { signIncidencePhoto } from '@/lib/storage/incidence-photo'
import { ResidentMessageThread } from './_components/ResidentMessageThread'

const categoryLabels: Record<IncidenceCategory, string> = {
  plumbing: 'Fontanería', electricity: 'Electricidad', cleaning: 'Limpieza',
  elevator: 'Ascensor', structure: 'Estructura', access: 'Acceso',
  noise: 'Ruido', other: 'Otros',
}

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function ResidentIncidenciaDetailPage({ params }: PageProps) {
  const { id } = await params
  const { userId } = await requireResident()

  const supabase = await createSupabaseServerClient()
  // RLS limita la consulta a la comunidad del vecino: si no hay fila, o no
  // existe o no es suya. En ambos casos 404.
  const { data: inc, error } = await supabase
    .from('incidences')
    .select('id,title,description,category,urgency,status,photo_url,ai_response,ai_summary,created_at')
    .eq('id', id)
    .single()

  if (error || !inc) notFound()

  const photoUrl = await signIncidencePhoto(supabase, inc.photo_url)

  return (
    <div className="p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          href="/vecino/incidencias"
          className="inline-flex items-center gap-1.5 text-ink-soft hover:text-ink text-sm transition-colors"
        >
          <ArrowLeft size={15} strokeWidth={1.75} />
          Volver a mis incidencias
        </Link>

        <header className="space-y-3">
          <h1 className="text-2xl font-bold text-ink leading-tight">{inc.title}</h1>
          <div className="flex items-center gap-2 flex-wrap">
            <UrgencyBadge urgency={inc.urgency as IncidenceUrgency} />
            <StatusBadge status={inc.status as IncidenceStatus} />
            <span className="text-ink-faint text-xs">
              {categoryLabels[inc.category as IncidenceCategory] ?? 'Otros'}
              {' · '}
              {inc.created_at
                ? format(new Date(inc.created_at), "d 'de' MMMM yyyy 'a las' HH:mm", { locale: es })
                : 'Sin fecha'}
            </span>
          </div>
        </header>

        <section className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl p-6">
          <h2 className="text-ink-soft text-xs font-semibold uppercase tracking-wide mb-3">Descripción</h2>
          <p className="text-ink-soft text-sm leading-relaxed whitespace-pre-wrap">{inc.description}</p>
          {photoUrl && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={photoUrl}
              alt="Foto adjunta a la incidencia"
              className="mt-4 rounded-lg border border-[color:var(--glass-border)] w-full max-w-md max-h-80 object-cover"
            />
          )}
        </section>

        {inc.ai_response && (
          <section className="bg-brand/10 border border-brand/30 rounded-xl p-4">
            <h2 className="flex items-center gap-1.5 text-brand text-xs font-semibold uppercase tracking-wide mb-2">
              <Sparkles size={13} strokeWidth={2} />
              Respuesta automática
            </h2>
            {inc.ai_summary && (
              <p className="text-ink-soft text-xs italic mb-2">{inc.ai_summary}</p>
            )}
            <p className="text-ink text-sm leading-relaxed whitespace-pre-wrap">{inc.ai_response}</p>
          </section>
        )}

        <ResidentMessageThread incidenceId={id} userId={userId} />
      </div>
    </div>
  )
}
