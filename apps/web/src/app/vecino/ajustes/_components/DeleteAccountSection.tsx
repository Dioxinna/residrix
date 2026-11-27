'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { TriangleAlert } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'

const CONFIRMATION = 'ELIMINAR'

export function DeleteAccountSection() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)

  function close() {
    if (busy) return
    setOpen(false)
    setConfirmation('')
  }

  async function handleDelete() {
    setBusy(true)
    const res = await fetch('/api/auth/delete-account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmation }),
    })

    if (!res.ok) {
      const { error } = await res.json().catch(() => ({ error: null }))
      setBusy(false)
      toast.error(error ?? 'No se pudo eliminar la cuenta')
      return
    }

    // La cuenta ya no existe: a partir de aquí cualquier petición daría 401.
    router.replace('/login')
    router.refresh()
  }

  return (
    <section className="mt-10 rounded-xl border border-red-600/30 bg-red-600/5 p-5">
      <h2 className="flex items-center gap-2 text-ink font-semibold text-sm">
        <TriangleAlert size={16} className="text-red-600 dark:text-red-400" />
        Eliminar mi cuenta
      </h2>
      <p className="mt-2 max-w-prose text-sm text-ink-soft">
        Se borran tu perfil, tus datos de acceso y tus preferencias de aviso. Las
        incidencias y mensajes que escribiste se quedan en el historial de la
        comunidad, pero sin tu nombre. No se puede deshacer.
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 min-h-11 rounded-full border border-red-600/40 px-4 text-sm font-medium text-red-700 hover:bg-red-600 hover:text-white dark:text-red-400 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
      >
        Eliminar mi cuenta
      </button>

      <Modal open={open} onClose={close} title="Eliminar mi cuenta" busy={busy} className="max-w-sm">
        <p className="text-sm text-ink-soft">
          Esta acción es irreversible. Perderás el acceso a tu comunidad y
          necesitarás un código de invitación nuevo para volver a entrar.
        </p>
        <label htmlFor="confirmation" className="mt-5 block text-sm text-ink-soft">
          Escribe <span className="font-semibold text-ink">{CONFIRMATION}</span> para confirmar
        </label>
        <input
          id="confirmation"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
          autoComplete="off"
          disabled={busy}
          className="mt-2 w-full rounded-lg border border-[color:var(--glass-border)] bg-[color:var(--c-surface)] px-3 py-2.5 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-red-600"
        />
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="min-h-11 rounded-full px-4 text-sm font-medium text-ink-soft hover:text-ink disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={busy || confirmation.trim().toUpperCase() !== CONFIRMATION}
            className="min-h-11 rounded-full bg-red-600 px-5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            {busy ? 'Eliminando…' : 'Eliminar cuenta'}
          </button>
        </div>
      </Modal>
    </section>
  )
}
