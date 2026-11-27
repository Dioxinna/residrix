'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

const INPUT_CLASS =
  'w-full bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-lg px-3 py-2.5 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-violet-500'

export function JoinForm({ initialCode }: { initialCode: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState(initialCode)
  const [error, setError] = useState<string | null>(null)

  const trimmedName = fullName.trim()
  const trimmedEmail = email.trim().toLowerCase()
  const trimmedCode = code.trim()

  const canSubmit =
    trimmedName.length > 0 &&
    trimmedEmail.length > 0 &&
    password.length >= 8 &&
    trimmedCode.length === 8

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit || pending) return
    setError(null)

    startTransition(async () => {
      let res: Response
      try {
        res = await fetch('/api/auth/signup-with-invitation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: trimmedCode.toLowerCase(),
            full_name: trimmedName,
            email: trimmedEmail,
            password,
          }),
        })
      } catch {
        setError('No se pudo conectar con el servidor. Inténtalo de nuevo.')
        return
      }

      const payload = await res.json().catch(() => ({}) as { error?: string })

      if (!res.ok) {
        // El endpoint devuelve mensajes distintos para código inexistente (404),
        // ya usado (409) o caducado (410). Los mostramos tal cual.
        setError(payload?.error ?? 'No se pudo completar el registro')
        return
      }

      const supabase = createSupabaseBrowserClient()
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      })
      if (signInError) {
        toast.success('Cuenta creada. Inicia sesión con tu email y contraseña.')
        router.replace('/login')
        return
      }

      toast.success('¡Bienvenido a Residrix!')
      router.replace('/vecino')
    })
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="glass rounded-2xl p-6 border border-[color:var(--glass-border)] space-y-4"
    >
      <p className="text-sm text-ink-soft">
        Crea tu cuenta con el código de invitación que te ha enviado tu administrador de fincas.
      </p>

      <div>
        <label htmlFor="join-full-name" className="block text-sm font-medium text-ink-soft mb-1.5">
          Nombre completo
        </label>
        <input
          id="join-full-name"
          name="full_name"
          type="text"
          required
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Ana García"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label htmlFor="join-email" className="block text-sm font-medium text-ink-soft mb-1.5">
          Email
        </label>
        <input
          id="join-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="vecino@comunidad.es"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label htmlFor="join-password" className="block text-sm font-medium text-ink-soft mb-1.5">
          Contraseña
        </label>
        <input
          id="join-password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mínimo 8 caracteres"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label htmlFor="join-code" className="block text-sm font-medium text-ink-soft mb-1.5">
          Código de invitación
        </label>
        <input
          id="join-code"
          name="code"
          type="text"
          required
          inputMode="text"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={8}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ''))}
          placeholder="AB12CD34"
          className={`${INPUT_CLASS} text-center font-mono text-base tracking-[0.3em]`}
        />
      </div>

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 text-sm text-red-700 dark:text-red-300"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}

      {/* Alta = aceptación: el enlace tiene que estar antes del botón. */}
      <p className="text-center text-xs text-ink-faint">
        Al crear la cuenta aceptas las{' '}
        <Link href="/legal/terminos" className="text-brand hover:text-brand-soft">
          condiciones de uso
        </Link>{' '}
        y la{' '}
        <Link href="/legal/privacidad" className="text-brand hover:text-brand-soft">
          política de privacidad
        </Link>
        .
      </p>

      <button
        type="submit"
        disabled={!canSubmit || pending}
        className="w-full rounded-full px-5 py-2.5 text-sm font-medium bg-brand hover:bg-brand-soft text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {pending ? 'Creando cuenta...' : 'Crear cuenta y unirme'}
      </button>

      <p className="text-center text-xs text-ink-faint">
        ¿Ya tienes cuenta?{' '}
        <Link href="/login" className="text-brand hover:text-brand-soft">
          Inicia sesión
        </Link>
      </p>
    </form>
  )
}
