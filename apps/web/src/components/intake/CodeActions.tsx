import Link from 'next/link'
import { ExternalLink, Printer } from 'lucide-react'

/**
 * Lo que se hace con un código: llevarse el cartel al portal y comprobar
 * que el enlace abre WhatsApp como debe.
 *
 * Antes esto copiaba un texto al portapapeles y cada uno se montaba el
 * cartel en Word, sin el QR. Ahora va a una hoja A4 ya compuesta, lista
 * para imprimir o guardar en PDF.
 */
export function CodeActions({ code, link }: { code: string; link: string }) {
  return (
    <div className="flex items-center gap-1 mt-2">
      <Link
        href={`/cartel/${code}`}
        className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-brand"
      >
        <Printer size={13} strokeWidth={1.75} />
        Cartel A4
      </Link>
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
