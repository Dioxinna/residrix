'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { Building2 } from 'lucide-react'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

const INPUT =
  'w-full bg-surface border border-(--glass-border) rounded-lg px-3 py-2 text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm'

interface Props {
  firmId: string
  name: string
  phone: string | null
  email: string
}

export function FirmForm({ firmId, name, phone, email }: Props) {
  const router = useRouter()
  const supabase = createSupabaseBrowserClient()
  const [nombre, setNombre] = useState(name)
  const [telefono, setTelefono] = useState(phone ?? '')
  const [correo, setCorreo] = useState(email)
  const [saving, startSave] = useTransition()

  const cambiado =
    nombre.trim() !== name ||
    telefono.trim() !== (phone ?? '') ||
    correo.trim() !== email

  function save(e: React.FormEvent) {
    e.preventDefault()
    if (!nombre.trim()) {
      toast.error('El despacho tiene que llamarse de alguna manera')
      return
    }
    // La columna es obligatoria en la base: vaciarla reventaría el guardado.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      toast.error('Ese email de contacto no es válido')
      return
    }
    startSave(async () => {
      const { error } = await supabase
        .from('firms')
        .update({
          name: nombre.trim(),
          phone: telefono.trim() || null,
          email: correo.trim(),
        })
        .eq('id', firmId)
      if (error) {
        toast.error('No se pudo guardar')
        return
      }
      toast.success('Datos del despacho actualizados')
      router.refresh()
    })
  }

  return (
    <section className="bg-surface border border-(--glass-border) rounded-xl p-6 mb-6">
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0">
          <Building2 size={18} className="text-brand" strokeWidth={1.75} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-ink font-semibold text-sm mb-1">Tu despacho</h2>
          {/* Este nombre no es decoración: va en el pie de cada WhatsApp y
              encabeza los comunicados que reciben los vecinos. */}
          <p className="text-xs text-ink-soft mb-4">
            Este nombre firma tus comunicados y el pie de los mensajes de WhatsApp.
          </p>

          <form onSubmit={save} className="space-y-3">
            <label className="block">
              <span className="block text-sm font-medium text-ink-soft mb-1.5">
                Nombre del despacho
              </span>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Administraciones García"
                className={INPUT}
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-sm font-medium text-ink-soft mb-1.5">Teléfono</span>
                <input
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="+34 600 000 000"
                  className={INPUT}
                />
              </label>
              <label className="block">
                <span className="block text-sm font-medium text-ink-soft mb-1.5">
                  Email de contacto
                </span>
                <input
                  type="email"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  placeholder="info@despacho.es"
                  className={INPUT}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={!cambiado || saving}
              className="bg-brand hover:bg-brand-soft disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium rounded-lg px-4 py-2 text-sm transition-colors"
            >
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </form>
        </div>
      </div>
    </section>
  )
}
