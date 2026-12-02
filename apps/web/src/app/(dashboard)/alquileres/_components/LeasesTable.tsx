'use client'

import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { AlertTriangle } from 'lucide-react'
import { formatCents, LEASE_STATUS_LABEL, type LeaseStatus } from '@/lib/rentals'
import { LeaseDialog, type PropertyOption } from './LeaseDialog'

export interface LeaseRow {
  id: string
  tenant_name: string
  tenant_phone: string | null
  tenant_email: string | null
  starts_on: string
  ends_on: string | null
  rent_cents: number
  deposit_cents: number | null
  status: string
  property_id: string
  unit_number: string
  community_name: string | null
  /** Marcado vigente pero con la fecha de fin ya pasada. */
  expired: boolean
}

const ESTADO_CLASE: Record<LeaseStatus, string> = {
  active: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
  draft: 'text-ink-soft bg-[color:var(--c-surface)] border-[color:var(--glass-border)]',
  ended: 'text-ink-faint bg-[color:var(--c-surface)] border-[color:var(--glass-border)]',
}

function fecha(valor: string | null): string {
  if (!valor) return '—'
  const d = new Date(`${valor}T12:00:00Z`)
  return Number.isNaN(d.getTime()) ? '—' : format(d, 'd MMM yyyy', { locale: es })
}

export function LeasesTable({
  leases,
  properties,
  firmId,
}: {
  leases: LeaseRow[]
  properties: PropertyOption[]
  firmId: string
}) {
  if (leases.length === 0) {
    return (
      <div className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl px-6 py-12 text-center">
        <p className="text-ink-soft text-sm mb-1">Ningún contrato todavía.</p>
        <p className="text-ink-faint text-xs">
          Da de alta la vivienda primero y después su contrato.
        </p>
      </div>
    )
  }

  return (
    <div className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[color:var(--glass-border)] text-ink-soft text-xs uppercase tracking-wide">
            <th className="px-6 py-3 text-left">Inquilino</th>
            <th className="px-6 py-3 text-left">Vivienda</th>
            <th className="px-6 py-3 text-left hidden md:table-cell">Vigencia</th>
            <th className="px-6 py-3 text-right">Renta</th>
            <th className="px-6 py-3 text-left">Estado</th>
            <th className="px-6 py-3 text-right" />
          </tr>
        </thead>
        <tbody className="divide-y divide-[color:var(--glass-border)]">
          {leases.map((l) => (
            <tr key={l.id} className="hover:bg-[color:var(--glass-border)] transition-colors">
              <td className="px-6 py-4">
                <p className="text-ink font-medium">{l.tenant_name}</p>
                {l.tenant_phone && (
                  <p className="text-ink-faint text-xs mt-0.5">{l.tenant_phone}</p>
                )}
              </td>
              <td className="px-6 py-4 text-ink-soft">
                {l.unit_number}
                <span className="text-ink-faint text-xs block">{l.community_name ?? 'Fuera de tus comunidades'}</span>
              </td>
              <td className="px-6 py-4 text-ink-soft hidden md:table-cell whitespace-nowrap">
                {fecha(l.starts_on)} → {fecha(l.ends_on)}
                {l.expired && (
                  <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 text-xs mt-0.5">
                    <AlertTriangle size={12} /> vencido
                  </span>
                )}
              </td>
              <td className="px-6 py-4 text-ink text-right tabular-nums whitespace-nowrap">
                {formatCents(l.rent_cents)}
              </td>
              <td className="px-6 py-4">
                <span
                  className={`text-[10px] uppercase tracking-wide font-bold border px-1.5 py-0.5 rounded ${
                    ESTADO_CLASE[l.status as LeaseStatus] ?? ESTADO_CLASE.draft
                  }`}
                >
                  {LEASE_STATUS_LABEL[l.status as LeaseStatus] ?? l.status}
                </span>
              </td>
              <td className="px-6 py-4 text-right">
                <LeaseDialog
                  mode="edit"
                  lease={l}
                  properties={properties}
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
