'use client'

import { PropertyDialog, type CommunityOption, type OwnerOption } from './PropertyDialog'

export interface PropertyRow {
  id: string
  unit_number: string
  community_id: string | null
  community_name: string | null
  owner_id: string | null
  owner_name: string | null
  kind: string
  address: string | null
  city: string | null
  postal_code: string | null
}

/**
 * Los pisos que el despacho gestiona en alquiler y los de los edificios
 * que administra son dos cosas distintas, aunque ambas reciban
 * incidencias: se listan por separado y la columna de sitio cambia, porque
 * un piso en alquiler puede no estar en ninguna comunidad nuestra.
 */
export function PropertiesTable({
  properties,
  communities,
  owners,
  firmId,
  kind,
  emptyTitle,
  emptyHint,
}: {
  properties: PropertyRow[]
  communities: CommunityOption[]
  owners: OwnerOption[]
  firmId: string
  kind: 'community' | 'rental'
  emptyTitle: string
  emptyHint: string
}) {
  const filas = properties.filter((p) => p.kind === kind)

  if (filas.length === 0) {
    return (
      <div className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl px-6 py-12 text-center">
        <p className="text-ink-soft text-sm mb-1">{emptyTitle}</p>
        <p className="text-ink-faint text-xs">{emptyHint}</p>
      </div>
    )
  }

  return (
    <div className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[color:var(--glass-border)] text-ink-soft text-xs uppercase tracking-wide">
            <th className="px-6 py-3 text-left">Vivienda</th>
            <th className="px-6 py-3 text-left">Dónde</th>
            <th className="px-6 py-3 text-left">Propietario</th>
            <th className="px-6 py-3 text-right" />
          </tr>
        </thead>
        <tbody className="divide-y divide-[color:var(--glass-border)]">
          {filas.map((p) => (
            <tr key={p.id} className="hover:bg-[color:var(--glass-border)] transition-colors">
              <td className="px-6 py-3 text-ink font-medium">{p.unit_number}</td>
              <td className="px-6 py-3 text-ink-soft">
                {p.community_name ?? (
                  <>
                    {p.address ?? '—'}
                    {p.city && <span className="text-ink-faint text-xs block">{p.city}</span>}
                    {!p.community_id && (
                      <span className="text-[10px] uppercase tracking-wide font-bold text-ink-faint">
                        Fuera de tus comunidades
                      </span>
                    )}
                  </>
                )}
              </td>
              <td className="px-6 py-3 text-ink-soft">
                {p.owner_name ?? <span className="text-ink-faint">Sin asignar</span>}
              </td>
              <td className="px-6 py-3 text-right">
                <PropertyDialog
                  mode="edit"
                  property={p}
                  communities={communities}
                  owners={owners}
                  firmId={firmId}
                  trigger="Editar"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
