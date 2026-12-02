'use client'

import { useState } from 'react'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import { StatusBadge, UrgencyBadge } from '@/components/ui/badges'
import type { IncidenceCategory, IncidenceStatus, IncidenceUrgency } from '@residrix/types'
import { formatReference } from '@/lib/intake/format'
import { BulkBar, CATEGORY_LABEL, type CommunityOption } from './BulkBar'

export interface IncidenceRow {
  id: string
  reference: number | null
  title: string
  status: string
  urgency: string
  category: string
  scope: string | null
  created_at: string | null
  communityName: string | null
  reporterName: string | null
}

// Sin fecha no inventamos «hace unos segundos»: la celda lo dice con un guion.
function since(date: string | null): string {
  if (!date) return '—'
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: es })
}

/**
 * El listado, con selección para editar en lote.
 *
 * La selección vive en el cliente y se vacía al aplicar, porque después de
 * un `router.refresh()` las filas pueden haber salido del filtro: dejar
 * marcadas unas incidencias que ya no se ven es la forma de que el
 * siguiente cambio le caiga a quien no debía.
 */
export function IncidencesTable({
  rows,
  communities,
}: {
  rows: IncidenceRow[]
  communities: CommunityOption[]
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set())

  // Una fila que ya no está en la página no puede seguir seleccionada.
  const visibles = rows.map((r) => r.id)
  const marcadas = visibles.filter((id) => selected.has(id))
  const todas = marcadas.length > 0 && marcadas.length === visibles.length

  function alternar(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function alternarTodas() {
    setSelected(todas ? new Set() : new Set(visibles))
  }

  return (
    <>
      <div className="bg-surface border border-(--glass-border) rounded-xl overflow-x-auto mt-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-(--glass-border) text-ink-soft text-xs uppercase tracking-wide">
              <th className="pl-6 pr-2 py-3 w-10">
                <input
                  type="checkbox"
                  checked={todas}
                  onChange={alternarTodas}
                  disabled={rows.length === 0}
                  aria-label="Seleccionar todas las incidencias de la lista"
                  className="accent-violet w-4 h-4 align-middle"
                />
              </th>
              <th className="px-4 py-3 text-left">Título</th>
              <th className="px-6 py-3 text-left hidden md:table-cell">Comunidad</th>
              <th className="px-6 py-3 text-left hidden lg:table-cell">Categoría</th>
              <th className="px-6 py-3 text-left">Urgencia</th>
              <th className="px-6 py-3 text-left">Estado</th>
              <th className="px-6 py-3 text-left hidden md:table-cell">Fecha</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--glass-border)">
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-ink-faint">
                  No se encontraron incidencias
                </td>
              </tr>
            )}
            {rows.map((inc) => {
              const marcada = selected.has(inc.id)
              return (
                <tr
                  key={inc.id}
                  className={`transition-colors ${marcada ? 'bg-brand/8' : 'hover:bg-(--glass-border)'}`}
                >
                  <td className="pl-6 pr-2 py-4">
                    <input
                      type="checkbox"
                      checked={marcada}
                      onChange={() => alternar(inc.id)}
                      aria-label={`Seleccionar ${formatReference(inc.reference)} ${inc.title}`}
                      className="accent-violet w-4 h-4 align-middle"
                    />
                  </td>
                  <td className="px-4 py-4">
                    <Link
                      href={`/incidencias/${inc.id}`}
                      className="text-ink hover:text-brand font-medium transition-colors line-clamp-1"
                    >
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
                      {inc.reporterName ?? 'Usuario eliminado'}
                    </p>
                  </td>
                  <td className="px-6 py-4 text-ink-soft hidden md:table-cell">
                    {inc.communityName ?? '—'}
                  </td>
                  <td className="px-6 py-4 text-ink-soft hidden lg:table-cell">
                    {CATEGORY_LABEL[inc.category as IncidenceCategory]}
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
              )
            })}
          </tbody>
        </table>
      </div>

      {marcadas.length > 0 && (
        <BulkBar
          ids={marcadas}
          communities={communities}
          onDone={() => setSelected(new Set())}
          onClear={() => setSelected(new Set())}
        />
      )}
    </>
  )
}
