'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertTriangle, X } from 'lucide-react'
import type { IncidenceCategory, IncidenceStatus, IncidenceUrgency } from '@residrix/types'
import { CATEGORIES, STATUSES, URGENCIES, type BulkPatch } from '@/lib/incidences/bulk'

export const STATUS_LABEL: Record<IncidenceStatus, string> = {
  open: 'Abierta',
  in_progress: 'En progreso',
  pending_neighbor: 'Pendiente del vecino',
  resolved: 'Resuelta',
  closed: 'Cerrada',
}

export const URGENCY_LABEL: Record<IncidenceUrgency, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  critical: 'Crítica',
}

export const CATEGORY_LABEL: Record<IncidenceCategory, string> = {
  plumbing: 'Fontanería',
  electricity: 'Electricidad',
  cleaning: 'Limpieza',
  elevator: 'Ascensor',
  structure: 'Estructura',
  access: 'Acceso',
  noise: 'Ruido',
  other: 'Otros',
}

export interface CommunityOption {
  id: string
  name: string
}

const SIN_CAMBIO = ''

const SELECT =
  'bg-surface border border-(--glass-border) rounded-lg px-2.5 py-1.5 text-sm text-ink focus-visible:outline-2 focus-visible:outline-violet'

/**
 * La barra que aparece al seleccionar incidencias.
 *
 * Cada desplegable empieza en «sin cambio» y solo viaja lo que se toca: así
 * cambiar la urgencia de veinte avisos no les reescribe de paso la
 * categoría con lo que hubiera puesto en el desplegable.
 */
export function BulkBar({
  ids,
  communities,
  onDone,
  onClear,
}: {
  ids: string[]
  communities: CommunityOption[]
  onDone: () => void
  onClear: () => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [status, setStatus] = useState<string>(SIN_CAMBIO)
  const [urgency, setUrgency] = useState<string>(SIN_CAMBIO)
  const [category, setCategory] = useState<string>(SIN_CAMBIO)
  const [communityId, setCommunityId] = useState<string>(SIN_CAMBIO)

  const patch: BulkPatch = {}
  if (status) patch.status = status as IncidenceStatus
  if (urgency) patch.urgency = urgency as IncidenceUrgency
  if (category) patch.category = category as IncidenceCategory
  if (communityId) patch.communityId = communityId

  const hayCambios = Object.keys(patch).length > 0

  function aplicar() {
    startTransition(async () => {
      const res = await fetch('/api/incidencias/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, patch }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(body.error ?? 'No se pudo aplicar el cambio')
        return
      }

      const n = body.actualizadas ?? 0
      toast.success(n === 1 ? '1 incidencia actualizada' : `${n} incidencias actualizadas`)
      // Lo que no se ha hecho se dice: si no, parece que se ha hecho todo.
      if (body.saltadasPorAlquiler > 0) {
        toast.info(
          body.saltadasPorAlquiler === 1
            ? '1 era de alquiler y no se ha movido de comunidad.'
            : `${body.saltadasPorAlquiler} eran de alquiler y no se han movido de comunidad.`,
        )
      }
      if (body.ajenas > 0) {
        toast.error(`${body.ajenas} ya no existen o no son de tu despacho`)
      }

      setStatus(SIN_CAMBIO)
      setUrgency(SIN_CAMBIO)
      setCategory(SIN_CAMBIO)
      setCommunityId(SIN_CAMBIO)
      onDone()
      router.refresh()
    })
  }

  return (
    <div className="sticky bottom-4 z-20 mt-4">
      <div className="bg-surface border border-brand/40 rounded-xl shadow-lg px-4 py-3 flex flex-wrap items-center gap-2">
        <span className="text-ink text-sm font-medium mr-1">
          {ids.length} seleccionada{ids.length === 1 ? '' : 's'}
        </span>

        <select
          aria-label="Cambiar estado"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          disabled={pending}
          className={SELECT}
        >
          <option value={SIN_CAMBIO}>Estado…</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_LABEL[s]}</option>
          ))}
        </select>

        <select
          aria-label="Cambiar urgencia"
          value={urgency}
          onChange={(e) => setUrgency(e.target.value)}
          disabled={pending}
          className={SELECT}
        >
          <option value={SIN_CAMBIO}>Urgencia…</option>
          {URGENCIES.map((u) => (
            <option key={u} value={u}>{URGENCY_LABEL[u]}</option>
          ))}
        </select>

        <select
          aria-label="Cambiar categoría"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          disabled={pending}
          className={SELECT}
        >
          <option value={SIN_CAMBIO}>Categoría…</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>
          ))}
        </select>

        <select
          aria-label="Mover a otra comunidad"
          value={communityId}
          onChange={(e) => setCommunityId(e.target.value)}
          disabled={pending || communities.length === 0}
          className={SELECT}
        >
          <option value={SIN_CAMBIO}>Comunidad…</option>
          {communities.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <div className="flex-1" />

        <button
          type="button"
          onClick={onClear}
          disabled={pending}
          className="inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink px-2 py-1.5"
        >
          <X size={14} />
          Quitar selección
        </button>
        <button
          type="button"
          onClick={aplicar}
          disabled={pending || !hayCambios}
          className="bg-brand hover:bg-brand-soft disabled:opacity-40 text-white text-sm font-medium px-4 py-2 rounded-lg"
        >
          {pending ? 'Aplicando…' : 'Aplicar'}
        </button>

        {status && (
          <p className="w-full flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle size={13} className="mt-0.5 shrink-0" />
            <span>
              Cambiar el estado avisa a cada vecino que reportó, por correo o por el
              mismo WhatsApp por el que escribió. Son {ids.length} aviso
              {ids.length === 1 ? '' : 's'}.
            </span>
          </p>
        )}
      </div>
    </div>
  )
}
