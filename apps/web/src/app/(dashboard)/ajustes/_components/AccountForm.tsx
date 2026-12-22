'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { User, KeyRound } from 'lucide-react'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

const INPUT =
  'w-full bg-surface border border-(--glass-border) rounded-lg px-3 py-2 text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm'

interface Props {
  userId: string
  fullName: string
  email: string
}

export function AccountForm({ userId, fullName, email }: Props) {
  const router = useRouter()
  const supabase = createSupabaseBrowserClient()
  const [name, setName] = useState(fullName)
  const [savingName, startSaveName] = useTransition()
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [savingPassword, startSavePassword] = useTransition()

  const nameChanged = name.trim() !== fullName && name.trim().length > 0

  function saveName(e: React.FormEvent) {
    e.preventDefault()
    startSaveName(async () => {
      // El nombre vive en dos sitios: `profiles`, que es lo que lee la app, y
      // los metadatos del usuario, que es lo que mira el alta por invitación.
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: name.trim() })
        .eq('id', userId)
      if (error) {
        toast.error('No se pudo guardar el nombre')
        return
      }
      await supabase.auth.updateUser({ data: { full_name: name.trim() } })
      toast.success('Nombre actualizado')
      router.refresh()
    })
  }

  function savePassword(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8) {
      toast.error('La contraseña debe tener al menos 8 caracteres')
      return
    }
    if (password !== repeat) {
      toast.error('Las dos contraseñas no coinciden')
      return
    }
    startSavePassword(async () => {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) {
        toast.error(
          error.message.toLowerCase().includes('different')
            ? 'Esa es la contraseña que ya tenías'
            : 'No se pudo cambiar la contraseña',
        )
        return
      }
      setPassword('')
      setRepeat('')
      toast.success('Contraseña cambiada')
    })
  }

  return (
    <section className="bg-surface border border-(--glass-border) rounded-xl p-6 mb-6">
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0">
          <User size={18} className="text-brand" strokeWidth={1.75} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-ink font-semibold text-sm mb-1">Tu cuenta</h2>
          <p className="text-xs text-ink-soft mb-4">
            Tu nombre es el que ven los vecinos al responderles.
          </p>

          <form onSubmit={saveName} className="space-y-3">
            <label className="block">
              <span className="block text-sm font-medium text-ink-soft mb-1.5">Tu nombre</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={INPUT}
              />
            </label>

            <label className="block">
              <span className="block text-sm font-medium text-ink-soft mb-1.5">Email</span>
              <input type="email" value={email} readOnly disabled className={INPUT + ' opacity-60'} />
              {/* Cambiar el email de acceso obliga a confirmarlo desde las dos
                  direcciones. Mientras no esté ese circuito, no se enseña
                  como si fuera un campo más. */}
              <span className="block text-xs text-ink-soft mt-1.5">
                Es con lo que entras. Para cambiarlo, escríbenos.
              </span>
            </label>

            <button
              type="submit"
              disabled={!nameChanged || savingName}
              className="bg-brand hover:bg-brand-soft disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium rounded-lg px-4 py-2 text-sm transition-colors"
            >
              {savingName ? 'Guardando…' : 'Guardar'}
            </button>
          </form>

          <hr className="border-(--glass-border) my-6" />

          <div className="flex items-center gap-2 mb-3">
            <KeyRound size={15} className="text-ink-soft" strokeWidth={1.75} />
            <h3 className="text-sm font-medium text-ink">Cambiar contraseña</h3>
          </div>

          <form onSubmit={savePassword} className="space-y-3">
            <label className="block">
              <span className="block text-sm font-medium text-ink-soft mb-1.5">
                Nueva contraseña (mínimo 8 caracteres)
              </span>
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={INPUT}
              />
            </label>
            <label className="block">
              <span className="block text-sm font-medium text-ink-soft mb-1.5">Repítela</span>
              <input
                type="password"
                autoComplete="new-password"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
                placeholder="••••••••"
                className={INPUT}
              />
            </label>
            <button
              type="submit"
              disabled={password.length === 0 || savingPassword}
              className="bg-brand hover:bg-brand-soft disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium rounded-lg px-4 py-2 text-sm transition-colors"
            >
              {savingPassword ? 'Cambiando…' : 'Cambiar contraseña'}
            </button>
          </form>
        </div>
      </div>
    </section>
  )
}
