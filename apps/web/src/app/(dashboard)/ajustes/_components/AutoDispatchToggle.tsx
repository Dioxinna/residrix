'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Siren } from 'lucide-react'

/**
 * El interruptor del aviso automático al proveedor.
 *
 * Lo que dice el panel importa tanto como lo que hace: encender esto es
 * autorizar que un correo salga sin que nadie lo lea, y el que lo enciende
 * tiene que saber que el encargo lo responde él ante la comunidad. Y si
 * falta una pieza —el asistente apagado, o ningún proveedor
 * predeterminado— se dice aquí, porque un despacho que se cree cubierto y
 * no lo está es peor que uno que lo tiene apagado.
 */
export function AutoDispatchToggle({
  initialEnabled,
  aiEnabled,
  defaultsCount,
}: {
  initialEnabled: boolean
  aiEnabled: boolean
  defaultsCount: number
}) {
  const [enabled, setEnabled] = useState(initialEnabled)
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  function toggle() {
    const next = !enabled
    setEnabled(next) // optimista
    startTransition(async () => {
      const res = await fetch('/api/firms/auto-dispatch-toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: next }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setEnabled(!next)
        toast.error(body.error ?? 'No se pudo actualizar')
        return
      }
      toast.success(next ? 'Aviso automático activado' : 'Aviso automático desactivado')
      router.refresh()
    })
  }

  return (
    <section className="bg-surface border border-(--glass-border) rounded-xl p-6 mb-6">
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
          <Siren size={18} className="text-amber-600 dark:text-amber-400" strokeWidth={1.75} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3 mb-1">
            <h2 className="text-ink font-semibold text-sm">Avisar al proveedor en incidencias críticas</h2>
            <button
              onClick={toggle}
              disabled={pending}
              role="switch"
              aria-checked={enabled}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet ${
                enabled ? 'bg-amber-500' : 'bg-(--glass-border)'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
          <p className="text-sm text-ink-soft">
            Cuando la IA clasifica una incidencia como crítica, se envía el parte de trabajo al
            proveedor predeterminado de ese tipo sin esperar a que lo mires. Sale una sola vez por
            incidencia.
          </p>

          {enabled ? (
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-2">
              Encendido: el parte es un encargo que se le factura a la comunidad y lo respondes tú.
              Cada envío queda registrado en la incidencia, con la hora y si salió solo.
            </p>
          ) : (
            <p className="text-xs text-ink-faint mt-2">
              Apagado: las críticas se quedan esperando a que le des al botón «Avisar» en la
              incidencia.
            </p>
          )}

          {enabled && !aiEnabled && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-2">
              Pero el asistente IA está apagado, así que nada se clasifica como crítico solo: esto
              no va a saltar nunca hasta que lo enciendas.
            </p>
          )}
          {enabled && aiEnabled && defaultsCount === 0 && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-2">
              Pero no has marcado ningún proveedor como predeterminado, así que no hay a quién
              avisar. Márcalo en Proveedores.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
