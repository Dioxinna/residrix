import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft } from 'lucide-react'
import { LEGAL } from '@/lib/legal'

const paginas = [
  { href: '/legal/aviso-legal', label: 'Aviso legal' },
  { href: '/legal/privacidad', label: 'Privacidad' },
  { href: '/legal/terminos', label: 'Condiciones de uso' },
]

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-4 px-6 py-8">
        <Link href="/" className="flex items-center gap-2">
          <Image src="/brand/icon.png" alt="" width={24} height={24} className="h-6 w-6 object-contain" />
          <span className="font-semibold text-ink">Residrix</span>
        </Link>
        <Link
          href="/"
          className="flex items-center gap-1.5 text-sm text-ink-soft transition-colors hover:text-ink"
        >
          <ArrowLeft size={15} />
          Volver al inicio
        </Link>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-16">
        {children}

        <nav className="mt-14 border-t border-[color:var(--glass-border)] pt-6">
          <p className="mb-3 text-xs uppercase tracking-wide text-ink-faint">Otros documentos</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {paginas.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className="text-brand transition-colors hover:text-brand-soft">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-xs text-ink-faint">
            Última actualización: {LEGAL.ultimaActualizacion}
          </p>
        </nav>
      </main>
    </div>
  )
}
