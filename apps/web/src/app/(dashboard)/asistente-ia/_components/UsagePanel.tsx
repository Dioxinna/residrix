import { Activity } from 'lucide-react'
import { USAGE_LABEL, type AIUsageSummary } from '@/lib/ai/usage'

const MES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

/**
 * Consumo de IA del mes en curso. Cuenta llamadas, no euros: para dar un
 * importe harían falta los tokens de cada respuesta, y eso lo tendrían que
 * devolver los proveedores.
 *
 * No hay cupo: esto informa, no corta.
 */
export function UsagePanel({ resumen }: { resumen: AIUsageSummary }) {
  const mes = MES[resumen.mes - 1] ?? ''

  return (
    <section className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl px-6 py-5 mb-6">
      <header className="flex items-center gap-2 mb-3 flex-wrap">
        <Activity size={15} className="text-brand" strokeWidth={2} />
        <h2 className="text-ink text-sm font-semibold">Consumo de IA en {mes}</h2>
        <span className="text-xs text-ink-faint">
          {resumen.total} llamada{resumen.total === 1 ? '' : 's'}
        </span>
        {resumen.fallidas > 0 && (
          <span className="text-[10px] uppercase tracking-wide font-bold text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5 rounded">
            {resumen.fallidas} con error
          </span>
        )}
      </header>

      {resumen.total === 0 ? (
        <p className="text-ink-faint text-xs">
          Todavía no se ha llamado a la IA este mes.
        </p>
      ) : (
        <ul className="space-y-2">
          {resumen.porTipo.map(({ kind, n }) => (
            <li key={kind} className="flex items-center gap-3">
              <span className="text-ink-soft text-xs w-48 shrink-0">{USAGE_LABEL[kind]}</span>
              <span
                className="h-1.5 rounded-full bg-brand/70 min-w-1"
                style={{ width: `${Math.round((n / resumen.total) * 100)}%` }}
                aria-hidden
              />
              <span className="text-ink text-xs tabular-nums">{n}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
