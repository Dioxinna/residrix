'use client'

import { toast } from 'sonner'
import { Copy, ExternalLink } from 'lucide-react'
import { joinInstructions } from '@/lib/whatsapp/public'

/**
 * Copiar el texto del cartel y abrir el enlace para comprobarlo. Va
 * aparte del QR porque la tarjeta se pinta en el servidor y esto necesita
 * el portapapeles del navegador.
 */
export function CodeActions({
  name,
  code,
  link,
}: {
  name: string
  code: string
  link: string
}) {
  async function copiar() {
    try {
      await navigator.clipboard.writeText(joinInstructions(name, code))
      toast.success('Texto copiado, listo para el cartel del portal')
    } catch {
      // Sin permiso de portapapeles el código sigue a la vista y se puede
      // seleccionar a mano. No merece un error rojo.
      toast.info('Copia el código a mano')
    }
  }

  return (
    <div className="flex items-center gap-1 mt-2">
      <button
        type="button"
        onClick={copiar}
        className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-brand"
      >
        <Copy size={13} strokeWidth={1.75} />
        Copiar aviso
      </button>
      <a
        href={link}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-brand ml-3"
      >
        <ExternalLink size={13} strokeWidth={1.75} />
        Probar
      </a>
    </div>
  )
}
