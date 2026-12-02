'use client'

import { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { Check, Circle, X, type LucideIcon, Building2, Printer, MessageCircle, Megaphone } from 'lucide-react'

interface Step {
  id: string
  label: string
  description: string
  done: boolean
  href: string
  cta: string
  icon: LucideIcon
}

interface Props {
  hasCommunity: boolean
  /** Alguien ha escaneado el QR o mandado el código: el cartel funcionó. */
  hasChannel: boolean
  hasIncidence: boolean
  hasAnnouncement: boolean
  /** Para llevar el botón del cartel directo a la primera comunidad. */
  firstJoinCode: string | null
}

const STORAGE_KEY = 'residrix.onboarding.dismissed'

// localStorage solo existe en el cliente. Leerlo en un efecto y guardarlo en
// estado provoca un render en cascada; useSyncExternalStore es la vía que
// React ofrece para esto: en el servidor devuelve «cerrado» (no pintamos
// nada) y al hidratar lee el valor real.
const oyentes = new Set<() => void>()

function suscribir(avisar: () => void) {
  oyentes.add(avisar)
  return () => { oyentes.delete(avisar) }
}

function leerDescartado() {
  return localStorage.getItem(STORAGE_KEY) === '1'
}

export function OnboardingChecklist({
  hasCommunity,
  hasChannel,
  hasIncidence,
  hasAnnouncement,
  firstJoinCode,
}: Props) {
  const dismissed = useSyncExternalStore(suscribir, leerDescartado, () => true)

  function dismiss() {
    localStorage.setItem(STORAGE_KEY, '1')
    oyentes.forEach((avisar) => avisar())
  }

  const steps: Step[] = [
    {
      id: 'community',
      label: 'Da de alta tu primera comunidad',
      description:
        'El edificio, su dirección y cuántas viviendas y locales tiene. Ese número es el mismo que le pasas en el presupuesto.',
      done: hasCommunity,
      href: '/comunidades',
      cta: 'Crear comunidad',
      icon: Building2,
    },
    {
      id: 'cartel',
      label: 'Cuelga el cartel en el portal',
      description:
        'Una hoja A4 con el QR, lista para imprimir. El vecino lo escanea, le da a enviar y su teléfono queda asociado a la comunidad. No instala nada.',
      done: hasChannel,
      href: firstJoinCode ? `/cartel/${firstJoinCode}` : '/comunidades',
      cta: 'Ver el cartel',
      icon: Printer,
    },
    {
      id: 'incidence',
      label: 'Recibe tu primer aviso',
      description:
        'Escríbete tú mismo por WhatsApp para verlo entrar: llega clasificado, con su número, y el remitente recibe la referencia en el chat.',
      done: hasIncidence,
      href: '/entrada',
      cta: 'Ver la bandeja',
      icon: MessageCircle,
    },
    {
      id: 'announcement',
      label: 'Manda un comunicado',
      description:
        'Un aviso para toda la comunidad. Sale por WhatsApp a los teléfonos vinculados y por correo a quien tenga cuenta.',
      done: hasAnnouncement,
      href: '/comunicados',
      cta: 'Nuevo comunicado',
      icon: Megaphone,
    },
  ]

  const allDone = steps.every((s) => s.done)
  if (allDone || dismissed) return null

  const completed = steps.filter((s) => s.done).length
  const next = steps.find((s) => !s.done)

  return (
    <section className="mb-8 bg-surface border border-(--glass-border) rounded-[var(--radius-glass)] p-6 relative overflow-hidden">
      <div
        className="absolute inset-0 -z-10 opacity-70"
        style={{ background: 'radial-gradient(120% 100% at 0% 0%, rgba(124,58,237,0.14), transparent 55%)' }}
        aria-hidden
      />
      <div className="flex items-start justify-between mb-4">
        <div>
          <h2 className="text-ink font-semibold text-lg mb-1">Configura tu despacho</h2>
          <p className="text-ink-soft text-sm">
            {completed} de {steps.length} completados
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Cerrar"
          className="text-ink-faint hover:text-ink-soft -mt-1 -mr-1 p-1"
        >
          <X size={16} />
        </button>
      </div>

      <div className="h-1.5 rounded-full overflow-hidden mb-5 bg-(--glass-border)">
        <div
          className="h-full bg-brand transition-all rounded-full"
          style={{ width: `${(completed / steps.length) * 100}%` }}
        />
      </div>

      <ul className="space-y-2">
        {steps.map((step) => {
          const Icon = step.icon
          const isNext = !step.done && step.id === next?.id
          return (
            <li
              key={step.id}
              className={`flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl border transition-colors ${
                step.done
                  ? 'border-transparent bg-(--glass-border) opacity-70'
                  : isNext
                    ? 'border-brand/30 bg-brand/8'
                    : 'border-(--glass-border) bg-transparent'
              }`}
            >
              <div className="shrink-0">
                {step.done ? (
                  <div className="w-6 h-6 rounded-full bg-brand flex items-center justify-center">
                    <Check size={14} strokeWidth={3} className="text-white" />
                  </div>
                ) : (
                  <Circle size={24} strokeWidth={1.5} className="text-ink-faint" />
                )}
              </div>
              <div className="flex-1 min-w-[12rem]">
                <div className={`font-medium text-sm ${step.done ? 'text-ink-soft line-through' : 'text-ink'}`}>
                  {step.label}
                </div>
                <div className="text-xs text-ink-faint mt-0.5">{step.description}</div>
              </div>
              {!step.done && (
                <Link
                  href={step.href}
                  className={`shrink-0 text-sm font-medium px-3 py-2 rounded-full flex items-center gap-1.5 ${
                    isNext
                      ? 'bg-brand hover:bg-brand-soft text-white'
                      : 'text-ink-soft hover:text-ink border border-(--glass-border) hover:border-(--glass-border)'
                  }`}
                >
                  <Icon size={14} />
                  {step.cta}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
