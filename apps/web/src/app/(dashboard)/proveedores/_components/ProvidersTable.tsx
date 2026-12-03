'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Mail, Phone, Star, Trash2 } from 'lucide-react'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { PROVIDER_LABEL } from '@/lib/ai/types'
import { ProviderDialog, type ProviderRow } from './ProviderDialog'

function typeLabel(t: string): string {
  return (PROVIDER_LABEL as Record<string, string>)[t] ?? 'Otro'
}

export function ProvidersTable({
  providers,
  firmId,
}: {
  providers: ProviderRow[]
  firmId: string
}) {
  const router = useRouter()
  const supabase = createSupabaseBrowserClient()
  const [deleting, startTransition] = useTransition()
  const [confirmId, setConfirmId] = useState<string | null>(null)

  // Marcar el favorito son dos escrituras y el índice único de la 028 hace
  // que el orden importe: lo resuelve la función de la base de una vez.
  function hacerPredeterminado(id: string) {
    startTransition(async () => {
      const { error } = await supabase.rpc('set_default_provider', { p_provider_id: id })
      if (error) {
        toast.error(`No se pudo marcar: ${error.message}`)
        return
      }
      toast.success('Predeterminado para su tipo')
      router.refresh()
    })
  }

  function remove(id: string) {
    startTransition(async () => {
      const { error } = await supabase.from('providers').delete().eq('id', id)
      if (error) {
        toast.error(`No se pudo borrar: ${error.message}`)
        return
      }
      toast.success('Proveedor borrado')
      setConfirmId(null)
      router.refresh()
    })
  }

  if (providers.length === 0) {
    return (
      <div className="bg-surface border border-(--glass-border) rounded-xl px-6 py-16 text-center">
        <p className="text-ink-soft text-sm mb-2">Aún no has añadido ningún proveedor.</p>
        <p className="text-ink-faint text-xs">
          Crea al menos uno por tipo y podrás mandarle el parte de trabajo desde la incidencia.
        </p>
      </div>
    )
  }

  return (
    <div className="bg-surface border border-(--glass-border) rounded-xl overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-surface border-b border-(--glass-border)">
          <tr className="text-left text-ink-faint text-xs uppercase tracking-wide">
            <th className="px-6 py-3 font-medium">Nombre</th>
            <th className="px-6 py-3 font-medium">Tipo</th>
            <th className="px-6 py-3 font-medium hidden md:table-cell">Contacto</th>
            <th className="px-6 py-3 font-medium">Acciones</th>
            <th className="px-6 py-3 font-medium text-right">·</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-(--glass-border)">
          {providers.map((p) => (
            <tr key={p.id} className="hover:bg-(--glass-border)">
              <td className="px-6 py-3">
                <p className="text-ink font-medium">
                  {p.name}
                  {p.is_default && (
                    <span className="ml-2 inline-flex items-center gap-1 text-[10px] uppercase tracking-wide font-bold text-brand bg-brand/10 border border-brand/30 px-1.5 py-0.5 rounded align-middle">
                      <Star size={9} strokeWidth={2.5} /> Predeterminado
                    </span>
                  )}
                </p>
                {p.contact_name && <p className="text-ink-faint text-xs">{p.contact_name}</p>}
                {!p.is_default && (
                  <button
                    onClick={() => hacerPredeterminado(p.id)}
                    disabled={deleting}
                    className="text-xs text-ink-faint hover:text-brand disabled:opacity-50 mt-0.5"
                  >
                    Hacer predeterminado
                  </button>
                )}
              </td>
              <td className="px-6 py-3">
                <span className="text-[10px] uppercase tracking-wide font-bold text-brand bg-brand/10 border border-brand/30 px-1.5 py-0.5 rounded">
                  {typeLabel(p.provider_type)}
                </span>
              </td>
              <td className="px-6 py-3 hidden md:table-cell text-ink-soft text-xs space-y-0.5">
                {p.phone && <p>{p.phone}</p>}
                {p.email && <p>{p.email}</p>}
              </td>
              <td className="px-6 py-3">
                <div className="flex items-center gap-2">
                  {p.phone && (
                    <a
                      href={`tel:${p.phone}`}
                      className="inline-flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-medium px-2 py-1 rounded border border-emerald-500/30"
                    >
                      <Phone size={12} /> Llamar
                    </a>
                  )}
                  {p.email && (
                    <a
                      href={`mailto:${p.email}`}
                      className="inline-flex items-center gap-1 bg-brand/10 hover:bg-brand/20 text-brand text-xs font-medium px-2 py-1 rounded border border-brand/30"
                    >
                      <Mail size={12} /> Email
                    </a>
                  )}
                </div>
              </td>
              <td className="px-6 py-3 text-right">
                <div className="inline-flex items-center gap-3">
                  <ProviderDialog firmId={firmId} mode="edit" provider={p} trigger="Editar" />
                  {confirmId === p.id ? (
                    <>
                      <button
                        onClick={() => remove(p.id)}
                        disabled={deleting}
                        className="inline-flex items-center min-h-9 px-2 text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 disabled:opacity-50"
                      >
                        Confirmar
                      </button>
                      <button
                        onClick={() => setConfirmId(null)}
                        disabled={deleting}
                        className="inline-flex items-center min-h-9 px-2 text-xs text-ink-faint hover:text-ink-soft"
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setConfirmId(p.id)}
                      className="inline-flex items-center justify-center min-h-9 min-w-9 text-ink-faint hover:text-red-600 dark:hover:text-red-400 transition-colors"
                      aria-label="Borrar proveedor"
                    >
                      <Trash2 size={14} strokeWidth={1.75} />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
