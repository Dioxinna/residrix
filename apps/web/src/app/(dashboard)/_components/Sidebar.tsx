'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  AlertTriangle,
  Megaphone,
  Building2,
  Truck,
  Mic,
  CreditCard,
  Settings,
  Inbox,
  KeyRound,
  Lock,
  type LucideIcon,
} from 'lucide-react'
import type { TierKey } from '@/lib/stripe'
import { tierIncludes, FEATURE_MIN_TIER, TIER_NAME, type FeatureKey } from '@/lib/features'
import { PendingBadge } from './PendingBadge'

interface NavLink {
  href: string
  label: string
  icon: LucideIcon
  feature?: FeatureKey
  /** Solo lo lleva Entrada: el resto no tiene nada que contar. */
  badge?: boolean
}

/**
 * El trabajo diario. Varias secciones **existen y funcionan** en sus rutas
 * pero no salen aquí, y conviene saber que la ausencia es deliberada:
 *
 * - Gastos, Liquidaciones e Informes: eran tres entradas de dieciséis
 *   dedicadas al dinero en un producto que dice no llevar la contabilidad.
 * - Documentos: solo lo ve el vecino que se ha dado de alta, y nadie entra a
 *   mirar si hay un acta nueva. Mientras los documentos no lleguen solos,
 *   adjuntarlos en un correo hace el mismo trabajo.
 *
 * Asistente IA y Vecinos tampoco están, pero esos sí se fusionaron: el
 * primero es una vista de Incidencias y el segundo vive en Comunidades.
 */
const navLinks: NavLink[] = [
  { href: '/dashboard',   label: 'Dashboard',   icon: LayoutDashboard },
  { href: '/entrada',     label: 'Entrada',     icon: Inbox,         feature: 'intake', badge: true },
  { href: '/incidencias', label: 'Incidencias', icon: AlertTriangle, feature: 'incidents' },
  { href: '/comunidades', label: 'Comunidades', icon: Building2 },
  { href: '/alquileres',  label: 'Alquileres',  icon: KeyRound,      feature: 'rentals' },
  { href: '/comunicados', label: 'Comunicados', icon: Megaphone,     feature: 'announcements' },
  { href: '/proveedores', label: 'Proveedores', icon: Truck,         feature: 'providers' },
  { href: '/juntas',      label: 'Juntas',      icon: Mic,           feature: 'meeting_transcripts' },
]

/** La cuenta, no el trabajo. Van abajo, separadas por una línea. */
const accountLinks: NavLink[] = [
  { href: '/billing', label: 'Facturación', icon: CreditCard },
  { href: '/ajustes', label: 'Ajustes',     icon: Settings },
]

export function Sidebar({ tier }: { tier: TierKey }) {
  const pathname = usePathname()

  function render({ href, label, icon: Icon, feature, badge }: NavLink) {
    const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
    const locked = feature ? !tierIncludes(tier, feature) : false
    const minTier = feature ? FEATURE_MIN_TIER[feature] : null
    return (
      <Link
        key={href}
        href={href}
        className={`flex items-center gap-3 px-3 py-2 rounded-xl border border-transparent text-sm transition-all ${
          active
            ? 'glass text-ink font-medium'
            : locked
              ? 'text-ink-faint hover:text-ink-soft hover:glass'
              : 'text-ink-soft hover:text-ink hover:glass'
        }`}
        title={locked && minTier ? `Disponible en plan ${TIER_NAME[minTier]}` : undefined}
      >
        <Icon size={16} strokeWidth={1.75} className={active ? 'text-brand' : ''} />
        <span className="flex-1">{label}</span>
        {badge && !locked && <PendingBadge />}
        {locked && minTier && (
          <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide text-ink-faint">
            <Lock size={10} strokeWidth={2.5} />
            {TIER_NAME[minTier]}
          </span>
        )}
      </Link>
    )
  }

  return (
    <nav className="flex-1 px-3 py-4 overflow-y-auto flex flex-col">
      <div className="space-y-0.5">{navLinks.map(render)}</div>
      <div className="hairline my-3" />
      <div className="space-y-0.5">{accountLinks.map(render)}</div>
    </nav>
  )
}
