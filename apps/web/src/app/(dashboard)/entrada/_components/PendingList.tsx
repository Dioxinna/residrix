'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { MessageCircle, Mail, Trash2, AlertTriangle } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import { formatSender } from '@/lib/intake/format'

export interface PendingRow {
  id: string
  source: string
  from_identifier: string
  body: string | null
  received_at: string
  /** Veredicto de la IA. null = no se llegó a evaluar. */
  is_incidence: boolean | null
  triage_reason: string | null
  /** URLs ya firmadas en el servidor: aquí no se puede firmar nada. */
  photos: string[]
}

interface Community {
  id: string
  name: string
}

interface Grupo {
  identifier: string
  source: string
  mensajes: PendingRow[]
}

/** Un remitente puede haber escrito varias veces antes de que nadie lo mire. */
function agrupar(rows: PendingRow[]): Grupo[] {
  const mapa = new Map<string, Grupo>()
  for (const row of rows) {
    const clave = `${row.source}:${row.from_identifier}`
    const grupo = mapa.get(clave) ?? {
      identifier: row.from_identifier,
      source: row.source,
      mensajes: [],
    }
    grupo.mensajes.push(row)
    mapa.set(clave, grupo)
  }
  return [...mapa.values()]
}

export function PendingList({
  rows,
  communities,
}: {
  rows: PendingRow[]
  communities: Community[]
}) {
  const grupos = agrupar(rows)

  if (grupos.length === 0) {
    return (
      <div className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl px-6 py-16 text-center">
        <p className="text-ink-soft text-sm mb-1">No hay nada pendiente de vincular.</p>
        <p className="text-ink-faint text-xs">
          Lo que llegue de un remitente ya conocido se convierte en incidencia sin pasar por aquí.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {grupos.map((grupo) => (
        <SenderCard key={`${grupo.source}:${grupo.identifier}`} grupo={grupo} communities={communities} />
      ))}
    </div>
  )
}

function SenderCard({ grupo, communities }: { grupo: Grupo; communities: Community[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [communityId, setCommunityId] = useState(communities[0]?.id ?? '')
  const [displayName, setDisplayName] = useState('')

  const Icono = grupo.source === 'whatsapp' ? MessageCircle : Mail
  const etiqueta = grupo.source === 'whatsapp' ? 'WhatsApp' : 'Correo'
  const quien = formatSender(grupo.source, grupo.identifier)

  function enviar(accion: 'link' | 'discard') {
    if (accion === 'link' && !communityId) {
      toast.error('Elige una comunidad')
      return
    }
    startTransition(async () => {
      const res = await fetch('/api/intake/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: accion,
          source: grupo.source,
          identifier: grupo.identifier,
          communityId: accion === 'link' ? communityId : undefined,
          displayName: displayName.trim() || undefined,
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(body.error ?? 'No se pudo completar')
        return
      }
      if (accion === 'discard') {
        toast.success('Descartado')
      } else {
        const n = body.procesados ?? 0
        toast.success(
          n === 1 ? 'Vinculado. 1 mensaje convertido.' : `Vinculado. ${n} mensajes convertidos.`,
        )
        // Los que la IA no vio como incidencia no se convierten y siguen
        // en la bandeja: conviene decirlo o parece que se han perdido.
        if (body.descartados > 0) {
          toast.info(
            body.descartados === 1
              ? '1 mensaje no parecía una incidencia y sigue aquí.'
              : `${body.descartados} mensajes no parecían incidencias y siguen aquí.`,
          )
        }
        if (body.fallidos > 0) toast.error(`${body.fallidos} no se pudieron convertir`)
      }
      router.refresh()
    })
  }

  return (
    <section className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl overflow-hidden">
      <header className="px-6 py-4 border-b border-[color:var(--glass-border)] flex items-center gap-2 flex-wrap">
        <Icono size={15} className="text-brand" strokeWidth={2} />
        <span className="text-ink text-sm font-semibold">{quien}</span>
        <span className="text-[10px] uppercase tracking-wide font-bold text-ink-soft bg-[color:var(--glass-border)] px-1.5 py-0.5 rounded">
          {etiqueta}
        </span>
        <span className="text-xs text-ink-faint">
          {grupo.mensajes.length} mensaje{grupo.mensajes.length === 1 ? '' : 's'}
        </span>
      </header>

      <ul className="divide-y divide-[color:var(--glass-border)]">
        {grupo.mensajes.map((m) => (
          <li key={m.id} className="px-6 py-3">
            <p className="text-ink text-sm leading-relaxed whitespace-pre-wrap">
              {m.body?.trim() || <span className="text-ink-faint italic">Mensaje sin texto</span>}
            </p>

            {m.photos.length > 0 && (
              <div className="flex gap-2 mt-2 flex-wrap">
                {m.photos.map((url, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={url}
                    src={url}
                    alt={`Foto ${i + 1} de ${quien}`}
                    className="w-20 h-20 object-cover rounded-lg border border-[color:var(--glass-border)]"
                  />
                ))}
              </div>
            )}

            {m.is_incidence === false && (
              <p className="inline-flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2 py-1 mt-2">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                <span>
                  No parece una incidencia
                  {m.triage_reason ? `: ${m.triage_reason}` : '.'}
                </span>
              </p>
            )}

            <p className="text-xs text-ink-faint mt-1">
              {formatDistanceToNow(new Date(m.received_at), { addSuffix: true, locale: es })}
            </p>
          </li>
        ))}
      </ul>

      <div className="px-6 py-4 border-t border-[color:var(--glass-border)] bg-brand/5 flex items-end gap-3 flex-wrap">
        <div className="flex-1 min-w-48">
          <label
            htmlFor={`com-${grupo.identifier}`}
            className="block text-ink-soft text-xs font-medium mb-1"
          >
            Comunidad
          </label>
          <select
            id={`com-${grupo.identifier}`}
            value={communityId}
            onChange={(e) => setCommunityId(e.target.value)}
            className="w-full bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-lg px-3 py-2 text-ink text-sm"
          >
            {communities.length === 0 && <option value="">Sin comunidades</option>}
            {communities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-40">
          <label
            htmlFor={`nom-${grupo.identifier}`}
            className="block text-ink-soft text-xs font-medium mb-1"
          >
            Nombre <span className="text-ink-faint font-normal">(opcional)</span>
          </label>
          <input
            id={`nom-${grupo.identifier}`}
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Juana, 2ºC"
            className="w-full bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-lg px-3 py-2 text-ink text-sm"
          />
        </div>

        <button
          type="button"
          onClick={() => enviar('link')}
          disabled={pending}
          className="bg-brand hover:bg-brand-soft disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg"
        >
          {pending ? 'Vinculando…' : 'Vincular y convertir'}
        </button>

        <button
          type="button"
          onClick={() => enviar('discard')}
          disabled={pending}
          aria-label={`Descartar los mensajes de ${quien}`}
          className="text-ink-faint hover:text-red-600 disabled:opacity-50 p-2"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </section>
  )
}
