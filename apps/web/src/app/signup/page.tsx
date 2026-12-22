'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

const INPUT =
  'w-full glass-strong border border-(--glass-border) rounded-lg px-3 py-2.5 text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm'

export default function SignupPage() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [firmName, setFirmName] = useState('')
  const [firmPhone, setFirmPhone] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [comName, setComName] = useState('')
  const [comAddress, setComAddress] = useState('')
  const [comCity, setComCity] = useState('')
  const [comPostal, setComPostal] = useState('')
  const [comUnits, setComUnits] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8) {
      toast.error('La contraseña debe tener al menos 8 caracteres')
      return
    }
    const units = parseInt(comUnits, 10)
    if (isNaN(units) || units < 1) {
      toast.error('Di cuántas viviendas y locales tiene la comunidad')
      return
    }

    startTransition(async () => {
      const res = await fetch('/api/auth/signup-firm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firm_name: firmName,
          firm_phone: firmPhone || undefined,
          full_name: fullName,
          email,
          password,
          community: {
            name: comName,
            address: comAddress,
            city: comCity,
            postal_code: comPostal,
            units_count: units,
          },
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(body.error ?? 'No se pudo completar el registro')
        return
      }

      const supabase = createSupabaseBrowserClient()
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
      if (signInError) {
        toast.success('Cuenta creada. Inicia sesión con tu email y contraseña.')
        router.replace('/login')
        return
      }
      // Al panel directamente. Mandarlo a `/` funcionaba de rebote —el proxy
      // reenvía a un administrador ya autenticado— pero es un salto de más
      // que depende de que la cookie recién puesta llegue a esa petición.
      // `refresh()` descarta la caché del router, que podría servir la
      // portada de antes de la sesión.
      toast.success('¡Bienvenido a Residrix!')
      router.replace('/dashboard')
      router.refresh()
    })
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Image src="/brand/logo.png" alt="Residrix" width={220} height={220} priority className="mx-auto h-28 w-auto object-contain mb-2" />
          <p className="text-ink-soft text-sm">Crea tu cuenta de despacho</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="glass rounded-2xl p-6 border border-(--glass-border) space-y-4"
        >
          <Section title="Tu despacho">
            <Field label="Nombre del despacho">
              <input
                type="text"
                required
                value={firmName}
                onChange={(e) => setFirmName(e.target.value)}
                placeholder="Administraciones García"
                className={INPUT}
              />
            </Field>
            <Field label="Teléfono (opcional)">
              <input
                type="tel"
                value={firmPhone}
                onChange={(e) => setFirmPhone(e.target.value)}
                placeholder="+34 600 000 000"
                className={INPUT}
              />
            </Field>
          </Section>

          <Section title="Tu cuenta de administrador">
            <Field label="Tu nombre">
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ana García"
                className={INPUT}
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@despacho.es"
                className={INPUT}
              />
            </Field>
            <Field label="Contraseña (mínimo 8 caracteres)">
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={INPUT}
              />
            </Field>
          </Section>

          <Section title="Tu primera comunidad">
            <Field label="Nombre">
              <input
                type="text"
                required
                value={comName}
                onChange={(e) => setComName(e.target.value)}
                placeholder="Edificio Mar Azul"
                className={INPUT}
              />
            </Field>
            <Field label="Dirección">
              <input
                type="text"
                required
                value={comAddress}
                onChange={(e) => setComAddress(e.target.value)}
                placeholder="Calle Mayor 123"
                className={INPUT}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Ciudad">
                <input
                  type="text"
                  required
                  value={comCity}
                  onChange={(e) => setComCity(e.target.value)}
                  placeholder="Madrid"
                  className={INPUT}
                />
              </Field>
              <Field label="Código postal">
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  value={comPostal}
                  onChange={(e) => setComPostal(e.target.value)}
                  placeholder="28001"
                  className={INPUT}
                />
              </Field>
            </div>
            <Field label="Viviendas y locales">
              <input
                type="number"
                required
                min={1}
                value={comUnits}
                onChange={(e) => setComUnits(e.target.value)}
                placeholder="30"
                className={INPUT}
              />
            </Field>
            <p className="text-xs text-ink-faint">
              Las primeras 25 unidades son gratis. Luego podrás añadir las que quieras.
            </p>
          </Section>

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
            disabled={pending}
            className="w-full bg-brand hover:bg-brand-soft disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg py-2.5 text-sm transition-colors"
          >
            {pending ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>

          <p className="text-center text-xs text-ink-faint">
            ¿Ya tienes cuenta?{' '}
            <Link href="/login" className="text-brand hover:text-brand-soft">
              Inicia sesión
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h2 className="text-xs text-ink-faint uppercase tracking-wide font-medium">{title}</h2>
      {children}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-ink-soft mb-1.5">{label}</span>
      {children}
    </label>
  )
}
