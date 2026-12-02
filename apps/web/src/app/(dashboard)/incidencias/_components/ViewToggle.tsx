import Link from 'next/link'
import { List, Sparkles, Lock } from 'lucide-react'

/**
 * Lista contra agrupadas por IA. Son dos lecturas de las mismas filas, no
 * dos secciones: tenerlas separadas en el menú obligaba a mirar dos
 * pantallas para no dejarse una incidencia abierta.
 */
export function ViewToggle({ vista, aiAllowed }: { vista: 'lista' | 'ia'; aiAllowed: boolean }) {
  const base =
    'inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border transition-colors'
  const on = 'bg-surface border-(--glass-border) text-ink font-medium'
  const off = 'border-transparent text-ink-soft hover:text-ink'

  return (
    <div className="inline-flex gap-1 p-1 rounded-xl bg-(--glass-border)">
      <Link href="/incidencias" className={`${base} ${vista === 'lista' ? on : off}`}>
        <List size={14} strokeWidth={1.75} />
        Lista
      </Link>
      <Link
        href="/incidencias?vista=ia"
        className={`${base} ${vista === 'ia' ? on : off}`}
        title={aiAllowed ? undefined : 'Disponible en plan Pro'}
      >
        {aiAllowed ? <Sparkles size={14} strokeWidth={1.75} /> : <Lock size={12} strokeWidth={2.5} />}
        Agrupadas por IA
      </Link>
    </div>
  )
}
