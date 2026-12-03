'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Send } from 'lucide-react'

/**
 * Manda el parte de trabajo a un proveedor concreto.
 *
 * Pide confirmación aunque sea un solo clic: el correo que sale es un
 * encargo, y «¿seguro?» cuesta menos que un desplazamiento cobrado por
 * error. El segundo clic es el que envía.
 */
export function NotifyProviderButton({
  incidenceId,
  providerId,
  providerName,
  alreadySent,
}: {
  incidenceId: string
  providerId: string
  providerName: string
  alreadySent: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [confirming, setConfirming] = useState(false)

  function enviar() {
    startTransition(async () => {
      const res = await fetch(`/api/incidencias/${incidenceId}/avisar-proveedor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId }),
      })
      const body = await res.json().catch(() => ({}))
      setConfirming(false)
      if (!res.ok) {
        toast.error(body.error ?? 'No se pudo enviar el parte')
        return
      }
      toast.success(`Parte enviado a ${body.providerName ?? providerName}`)
      router.refresh()
    })
  }

  if (confirming) {
    return (
      <span className="inline-flex items-center gap-2">
        <button
          type="button"
          onClick={enviar}
          disabled={pending}
          className="inline-flex items-center gap-1 min-h-9 bg-brand hover:bg-brand-soft disabled:opacity-50 text-white text-xs font-medium px-3 py-1 rounded"
        >
          {pending ? 'Enviando…' : 'Enviar el parte'}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={pending}
          className="inline-flex items-center min-h-9 px-2 text-xs text-ink-faint hover:text-ink-soft"
        >
          Cancelar
        </button>
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="inline-flex items-center gap-1 min-h-9 bg-brand/10 hover:bg-brand/20 text-brand text-xs font-medium px-3 py-1 rounded border border-brand/30"
    >
      <Send size={12} /> {alreadySent ? 'Volver a avisar' : 'Avisar'}
    </button>
  )
}
