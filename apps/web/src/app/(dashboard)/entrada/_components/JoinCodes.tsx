'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Copy, KeyRound } from 'lucide-react'

export interface CommunityCode {
  id: string
  name: string
  join_code: string
}

/**
 * Los códigos que el despacho reparte a sus vecinos. Con un único número
 * de WhatsApp para todos los despachos, esto es lo que dice de quién es
 * cada remitente nuevo cuando su teléfono no consta en ninguna ficha.
 */
export function JoinCodes({ communities, phone }: { communities: CommunityCode[]; phone: string }) {
  if (communities.length === 0) return null

  return (
    <section className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl px-6 py-5 mb-6">
      <header className="flex items-center gap-2 mb-1">
        <KeyRound size={15} className="text-brand" strokeWidth={2} />
        <h2 className="text-ink text-sm font-semibold">Códigos para tus vecinos</h2>
      </header>
      <p className="text-ink-soft text-xs mb-4">
        Quien escriba por primera vez al <span className="text-ink tabular-nums">{phone}</span>{' '}
        y no tenga su teléfono en la ficha, recibirá la petición del código de su comunidad.
        Con mandarlo una vez, queda asociado para siempre.
      </p>

      <ul className="divide-y divide-[color:var(--glass-border)]">
        {communities.map((c) => (
          <CodeRow key={c.id} community={c} phone={phone} />
        ))}
      </ul>
    </section>
  )
}

function CodeRow({ community, phone }: { community: CommunityCode; phone: string }) {
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    const texto =
      `Para avisar de una incidencia, escribe por WhatsApp al ${phone} ` +
      `con el código ${community.join_code}.`
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
      toast.success('Texto copiado, listo para el cartel del portal')
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      // Sin permiso de portapapeles el código sigue a la vista: se puede
      // seleccionar a mano. No merece un error rojo.
      toast.info('Copia el código a mano')
    }
  }

  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span className="text-ink text-sm truncate">{community.name}</span>
      <div className="flex items-center gap-2 shrink-0">
        <code className="text-ink font-mono text-sm tracking-widest bg-brand/10 border border-brand/25 rounded px-2 py-1">
          {community.join_code}
        </code>
        <button
          type="button"
          onClick={copiar}
          aria-label={`Copiar el aviso con el código de ${community.name}`}
          className="text-ink-faint hover:text-brand p-1.5"
        >
          <Copy size={15} strokeWidth={1.75} />
        </button>
        {copiado && <span className="text-xs text-emerald-600 dark:text-emerald-400">Copiado</span>}
      </div>
    </li>
  )
}
