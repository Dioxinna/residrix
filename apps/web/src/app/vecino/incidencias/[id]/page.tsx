import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { requireResident } from '@/lib/auth/role'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { StatusBadge, UrgencyBadge } from '@/components/ui/badges'
import type { IncidenceCategory, IncidenceStatus, IncidenceUrgency } from '@residrix/types'
import { signIncidencePhotos } from '@/lib/storage/incidence-photo'
import { signIntakeMedia } from '@/lib/intake/media'
import { formatReference } from '@/lib/intake/format'
import { PhotoGallery } from '@/components/ui/PhotoGallery'
import { ResidentMessageThread } from './_components/ResidentMessageThread'

const categoryLabels: Record<IncidenceCategory, string> = {
  plumbing: 'Fontanería', electricity: 'Electricidad', cleaning: 'Limpieza',
  elevator: 'Ascensor', structure: 'Estructura', access: 'Acceso',
  noise: 'Ruido', other: 'Otros',
}

interface PageProps {
  params: Promise<{ id: string }>
}

export const metadata = { title: 'Aviso · Residrix' }

export default async function ResidentIncidenciaDetailPage({ params }: PageProps) {
  const { id } = await params
  const { userId } = await requireResident()

  const supabase = await createSupabaseServerClient()
  // RLS limita la consulta a la comunidad del vecino: si no hay fila, o no
  // existe o no es suya. En ambos casos 404.
  const { data: inc, error } = await supabase
    .from('incidences')
    // ai_response y ai_summary son material del administrador: un borrador que
    // todavía tiene que revisar y aceptar. Al vecino le llega, si acaso, como
    // mensaje en el hilo, no desde aquí.
    .select('id,reference,title,description,category,urgency,status,photo_url,photo_urls,external_photo_paths,created_at')
    .eq('id', id)
    .single()

  if (error || !inc) notFound()

  const [photoUrls, externalUrls] = await Promise.all([
    signIncidencePhotos(inc.photo_url, inc.photo_urls),
    signIntakeMedia(inc.external_photo_paths ?? [], supabase),
  ])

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
          <h1 className="text-2xl font-bold text-ink leading-tight">
            <span className="text-ink-faint font-semibold tabular-nums">
              {formatReference(inc.reference)}
            </span>{' '}
            {inc.title}
          </h1>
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

        <section className="bg-surface border border-(--glass-border) rounded-xl p-6">
          <h2 className="text-ink-soft text-xs font-semibold uppercase tracking-wide mb-3">Descripción</h2>
          <p className="text-ink-soft text-sm leading-relaxed whitespace-pre-wrap">{inc.description}</p>
          <PhotoGallery urls={[...photoUrls, ...externalUrls]} subject="la incidencia" />
        </section>

        <ResidentMessageThread incidenceId={id} userId={userId} />
      </div>
    </div>
  )
}
