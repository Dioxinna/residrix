import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { StatusBadge, UrgencyBadge } from '@/components/ui/badges'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { IncidenceCategory, IncidenceStatus, IncidenceUrgency } from '@residrix/types'
import { MessageThread } from './_components/MessageThread'
import { StatusSelector } from './_components/StatusSelector'
import { AcceptAIResponseButton } from './_components/AcceptAIResponseButton'
import { NotifyProviderButton } from './_components/NotifyProviderButton'
import { PROVIDER_LABEL, type ProviderType } from '@/lib/ai/types'
import { signIncidencePhotos } from '@/lib/storage/incidence-photo'
import { signIntakeMedia } from '@/lib/intake/media'
import { formatReference, formatExternalReporter } from '@/lib/intake/format'
import { PhotoGallery } from '@/components/ui/PhotoGallery'

const categoryLabels: Record<IncidenceCategory, string> = {
  plumbing: 'Fontanería', electricity: 'Electricidad', cleaning: 'Limpieza',
  elevator: 'Ascensor', structure: 'Estructura', access: 'Acceso',
  noise: 'Ruido', other: 'Otros',
}

interface PageProps {
  params: Promise<{ id: string }>
}

export const metadata = { title: 'Incidencia · Residrix' }

export default async function IncidenciaDetailPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createSupabaseServerClient()

  const [incResult, messagesResult, reportersResult] = await Promise.all([
    supabase
      .from('incidences')
      .select('*, communities(name, address), profiles!reported_by(full_name, unit_number, phone)')
      .eq('id', id)
      .single(),
    supabase
      .from('incidence_messages')
      .select('*, profiles!sender_id(full_name, role), contact_channels!external_contact_id(kind, identifier, display_name)')
      .eq('incidence_id', id)
      .order('created_at', { ascending: true }),
    // Quién ha avisado desde fuera de la app. Suele ser uno, pero cuando
    // dos vecinos cuentan el mismo problema del portal se unen en este
    // aviso y a los dos hay que contestarles.
    supabase
      .from('incidence_reporters')
      .select('created_at, contact_channels(kind, identifier, display_name)')
      .eq('incidence_id', id)
      .order('created_at', { ascending: true }),
  ])

  if (incResult.error || !incResult.data) notFound()
  const inc = incResult.data
  // Dos buckets: las fotos subidas desde la app y las que llegaron por
  // WhatsApp, que van aparte porque su policy no puede exigir un UUID de
  // usuario en la ruta. La galería solo ve una lista de URLs.
  const [photoUrls, externalUrls] = await Promise.all([
    signIncidencePhotos(inc.photo_url, inc.photo_urls),
    signIntakeMedia(inc.external_photo_paths ?? [], supabase),
  ])
  const messages = messagesResult.data ?? []

  // Proveedores a los que se puede mandar el parte. Si la IA propuso un tipo
  // se filtran por él; si no propuso nada —o el asistente está apagado— se
  // enseñan todos, porque avisar a un proveedor no puede depender de que la
  // IA haya acertado. RLS filtra por firma del usuario actual.
  const providersQuery = supabase
    .from('providers')
    .select('id, name, provider_type, contact_name, phone, email, is_default')
    .order('name')
  const { data: providerRows } = inc.ai_suggested_provider
    ? await providersQuery.eq('provider_type', inc.ai_suggested_provider)
    : await providersQuery
  const suggestedProviders = providerRows ?? []

  // Lo que ya salió. Es el registro de la 028: quién fue avisado, cuándo, y
  // si lo mandó alguien o salió solo.
  const { data: dispatchRows } = await supabase
    .from('incidence_dispatches')
    .select('id, provider_name, provider_email, trigger, sent_at, sent_by, profiles:sent_by(full_name)')
    .eq('incidence_id', id)
    .order('sent_at', { ascending: false })
  const dispatches = dispatchRows ?? []
  const avisados = new Set(dispatches.map((d) => d.provider_name))

  // Si es de un alquiler, quién vive ahí importa más que quién la reportó:
  // la reparación se le factura al propietario, no a la comunidad.
  const alquiler =
    inc.scope === 'rental' && inc.property_id
      ? (
          await supabase
            .from('properties')
            .select('unit_number, communities(name), owners(full_name, phone), leases(tenant_name, tenant_phone, status)')
            .eq('id', inc.property_id)
            .maybeSingle()
        ).data
      : null

  const reporter = inc.profiles as { full_name: string; unit_number: string | null; phone: string | null } | null
  const externos = (reportersResult.data ?? [])
    .map((r) => r.contact_channels as { kind: string; identifier: string; display_name: string | null } | null)
    .filter((c): c is { kind: string; identifier: string; display_name: string | null } => c !== null)
  const community = inc.communities as { name: string; address: string } | null

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-ink">
              <span className="text-ink-faint font-semibold tabular-nums">
                {formatReference(inc.reference)}
              </span>{' '}
              {inc.title}
            </h1>
            <p className="text-ink-soft text-sm mt-1">
              {community?.name}
              {inc.created_at && ` · ${format(new Date(inc.created_at), "d MMM yyyy 'a las' HH:mm", { locale: es })}`}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {inc.scope === 'rental' && (
              <span className="text-[10px] uppercase tracking-wide font-bold text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5 rounded">
                Alquiler
              </span>
            )}
            <UrgencyBadge urgency={inc.urgency as IncidenceUrgency} />
            <StatusBadge status={inc.status as IncidenceStatus} />
          </div>
        </div>
      </div>

      {alquiler && (
        <section className="bg-amber-500/5 border border-amber-500/25 rounded-xl px-6 py-4 mb-6">
          <h2 className="text-ink font-semibold text-sm mb-2">Vivienda alquilada</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-ink-faint text-xs">Vivienda</dt>
              <dd className="text-ink">{alquiler.unit_number}</dd>
            </div>
            <div>
              <dt className="text-ink-faint text-xs">Propietario</dt>
              <dd className="text-ink">
                {(alquiler.owners as { full_name: string } | null)?.full_name ?? 'Sin asignar'}
              </dd>
            </div>
            <div>
              <dt className="text-ink-faint text-xs">Inquilino</dt>
              <dd className="text-ink">
                {((alquiler.leases as Array<{ tenant_name: string; status: string }> | null) ?? [])
                  .find((l) => l.status === 'active')?.tenant_name ?? 'Sin contrato vigente'}
              </dd>
            </div>
          </dl>
          <p className="text-ink-faint text-xs mt-3">
            La reparación se le factura al propietario, no a la comunidad.
          </p>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-surface border border-(--glass-border) rounded-xl p-6">
            <h2 className="text-ink font-semibold text-sm mb-3">Descripción</h2>
            <p className="text-ink-soft text-sm leading-relaxed whitespace-pre-wrap">{inc.description}</p>
            <PhotoGallery urls={[...photoUrls, ...externalUrls]} subject="la incidencia" />
          </section>

          {inc.ai_response && (
            <section className="bg-brand/8 border border-brand/25 rounded-xl p-6">
              <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
                <span className="text-brand text-xs font-semibold uppercase tracking-wide">✦ Respuesta IA sugerida</span>
                {inc.ai_suggested_provider && inc.ai_suggested_provider in PROVIDER_LABEL && (
                  <span className="text-[10px] uppercase tracking-wide font-bold text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5 rounded">
                    Llamar: {PROVIDER_LABEL[inc.ai_suggested_provider as ProviderType]}
                  </span>
                )}
              </div>
              {inc.ai_summary && (
                <p className="text-ink-soft text-xs mb-3 italic">Resumen: {inc.ai_summary}</p>
              )}
              <p className="text-ink text-sm leading-relaxed whitespace-pre-wrap">{inc.ai_response}</p>
              <div className="flex justify-end mt-4">
                <AcceptAIResponseButton incidenceId={id} alreadyAccepted={!!inc.ai_response_accepted_at} />
              </div>
            </section>
          )}

          <section className="bg-surface border border-(--glass-border) rounded-xl p-6">
            <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
              <span className="text-amber-700 dark:text-amber-300 text-xs font-semibold uppercase tracking-wide">
                {inc.ai_suggested_provider && inc.ai_suggested_provider in PROVIDER_LABEL
                  ? `Proveedor sugerido: ${PROVIDER_LABEL[inc.ai_suggested_provider as ProviderType]}`
                  : 'Avisar a un proveedor'}
              </span>
              {!inc.ai_suggested_provider && (
                <span className="text-ink-faint text-xs">La IA no ha sugerido tipo: elige tú.</span>
              )}
            </div>

            {dispatches.length > 0 && (
              <ul className="mb-4 space-y-1.5">
                {dispatches.map((d) => {
                  const quien = (d.profiles as { full_name: string } | null)?.full_name
                  return (
                    <li
                      key={d.id}
                      className="text-xs text-ink-soft bg-emerald-500/8 border border-emerald-500/25 rounded-lg px-3 py-2"
                    >
                      <span className="text-ink font-medium">Parte enviado a {d.provider_name}</span>
                      {d.provider_email && <span className="text-ink-faint"> ({d.provider_email})</span>}
                      {' · '}
                      {format(new Date(d.sent_at), "d 'de' MMMM 'a las' HH:mm", { locale: es })}
                      {' · '}
                      {d.trigger === 'auto_critical'
                        ? 'automático por ser crítica'
                        : `lo mandó ${quien ?? 'un administrador'}`}
                    </li>
                  )
                })}
              </ul>
            )}

            {suggestedProviders.length === 0 ? (
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="text-ink-soft text-sm">
                  {inc.ai_suggested_provider
                    ? 'Aún no tienes proveedores de este tipo. Añade uno para verlo aquí.'
                    : 'Aún no tienes proveedores en el directorio.'}
                </p>
                <a
                  href="/proveedores"
                  className="bg-brand hover:bg-brand-soft text-white text-xs font-medium px-3 py-1.5 rounded"
                >
                  Ir a Proveedores →
                </a>
              </div>
            ) : (
              <ul className="divide-y divide-(--glass-border) -mx-6">
                {suggestedProviders.map((p) => (
                  <li key={p.id} className="px-6 py-3 flex items-center justify-between gap-3 flex-wrap">
                    <div className="min-w-0">
                      <p className="text-ink text-sm font-medium">
                        {p.name}
                        {p.is_default && (
                          <span className="ml-2 text-[10px] uppercase tracking-wide font-bold text-brand bg-brand/10 border border-brand/30 px-1.5 py-0.5 rounded align-middle">
                            Predeterminado
                          </span>
                        )}
                      </p>
                      <p className="text-ink-faint text-xs">
                        {[p.contact_name, PROVIDER_LABEL[p.provider_type as ProviderType] ?? 'Otro']
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {p.phone && (
                        <a
                          href={`tel:${p.phone}`}
                          className="inline-flex items-center gap-1 min-h-9 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-medium px-3 py-1 rounded border border-emerald-500/30"
                        >
                          ☎ {p.phone}
                        </a>
                      )}
                      {p.email ? (
                        <NotifyProviderButton
                          incidenceId={id}
                          providerId={p.id}
                          providerName={p.name}
                          alreadySent={avisados.has(p.name)}
                        />
                      ) : (
                        <span className="text-ink-faint text-xs">Sin correo</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <MessageThread incidenceId={id} initialMessages={messages as Parameters<typeof MessageThread>[0]['initialMessages']} aiResponse={inc.ai_response ?? undefined} />
        </div>

        <div className="space-y-4">
          <section className="bg-surface border border-(--glass-border) rounded-xl p-5">
            <h3 className="text-ink font-semibold text-sm mb-3">Cambiar estado</h3>
            <StatusSelector incidenceId={id} currentStatus={inc.status as IncidenceStatus} />
          </section>

          <section className="bg-surface border border-(--glass-border) rounded-xl p-5 space-y-3">
            <h3 className="text-ink font-semibold text-sm">
              {externos.length > 1 ? `Vecinos (${externos.length})` : 'Vecino'}
            </h3>
            <div className="text-sm space-y-1">
              {reporter ? (
                <>
                  <p className="text-ink-soft">{reporter.full_name}</p>
                  {reporter.unit_number && <p className="text-ink-faint">Piso/puerta: {reporter.unit_number}</p>}
                  {reporter.phone && <p className="text-ink-faint">{reporter.phone}</p>}
                </>
              ) : externos.length === 0 ? (
                <p className="text-ink-faint">Sin datos de quien lo avisó</p>
              ) : null}
              {externos.map((c) => (
                <p key={`${c.kind}-${c.identifier}`} className="text-ink-soft">
                  {formatExternalReporter(c)}
                </p>
              ))}
            </div>
            {externos.length > 1 && (
              <p className="text-ink-faint text-xs">
                Han avisado de esto varios vecinos. Lo que respondas aquí les llega a todos.
              </p>
            )}
          </section>

          <section className="bg-surface border border-(--glass-border) rounded-xl p-5 space-y-2">
            <h3 className="text-ink font-semibold text-sm">Detalles</h3>
            <div className="text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-ink-faint">Categoría</span>
                <span className="text-ink-soft">{categoryLabels[inc.category as IncidenceCategory]}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-faint">Comunidad</span>
                <span className="text-ink-soft text-right">{community?.name}</span>
              </div>
              {inc.resolved_at && (
                <div className="flex justify-between">
                  <span className="text-ink-faint">Resuelta</span>
                  <span className="text-ink-soft">{format(new Date(inc.resolved_at), 'd MMM yyyy', { locale: es })}</span>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
