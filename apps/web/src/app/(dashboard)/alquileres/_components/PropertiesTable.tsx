'use client'

import { PropertyDialog, type CommunityOption, type OwnerOption } from './PropertyDialog'

export interface PropertyRow {
  id: string
  unit_number: string
  community_id: string
  community_name: string
  owner_id: string | null
  owner_name: string | null
}

export function PropertiesTable({
  properties,
  communities,
  owners,
  firmId,
}: {
  properties: PropertyRow[]
  communities: CommunityOption[]
  owners: OwnerOption[]
  firmId: string
}) {
  if (properties.length === 0) {
    return (
      <div className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl px-6 py-12 text-center">
        <p className="text-ink-soft text-sm mb-1">Ninguna vivienda dada de alta.</p>
        <p className="text-ink-faint text-xs">
          Al crear la primera comunidad con vecinos, sus pisos aparecen aquí solos.
        </p>
      </div>
    )
  }

  return (
    <div className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[color:var(--glass-border)] text-ink-soft text-xs uppercase tracking-wide">
            <th className="px-6 py-3 text-left">Vivienda</th>
            <th className="px-6 py-3 text-left">Comunidad</th>
            <th className="px-6 py-3 text-left">Propietario</th>
            <th className="px-6 py-3 text-right" />
          </tr>
        </thead>
        <tbody className="divide-y divide-[color:var(--glass-border)]">
          {properties.map((p) => (
            <tr key={p.id} className="hover:bg-[color:var(--glass-border)] transition-colors">
              <td className="px-6 py-3 text-ink font-medium">{p.unit_number}</td>
              <td className="px-6 py-3 text-ink-soft">{p.community_name}</td>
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
