/**
 * Agrupa incidencias abiertas por el patrón que les ha visto la IA.
 *
 * Es lo que permite contestar de una vez a los cinco vecinos que avisan de
 * la misma gotera. Las que no tienen patrón no se descartan: van juntas al
 * final, porque son las que nadie ha relacionado con nada y son justo las
 * que se quedan sin mirar.
 */

export interface GroupableIncidence {
  urgency: string
  ai_group_key: string | null
}

export interface Group<T> {
  /** null = sin patrón reconocido. */
  key: string | null
  items: T[]
}

const RANGO_URGENCIA: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
}

function rango(urgency: string | undefined): number {
  return RANGO_URGENCIA[urgency ?? ''] ?? 9
}

/**
 * Dentro de cada grupo manda la urgencia; entre grupos, la del más urgente
 * y, a igualdad, el que afecta a más vecinos. El grupo sin patrón siempre
 * al final.
 */
export function groupByAiKey<T extends GroupableIncidence>(rows: T[]): Group<T>[] {
  const SIN_GRUPO = '__nogroup__'
  const mapa = new Map<string, T[]>()

  for (const row of rows) {
    const k = row.ai_group_key ?? SIN_GRUPO
    const arr = mapa.get(k) ?? []
    arr.push(row)
    mapa.set(k, arr)
  }

  const grupos: Group<T>[] = []
  for (const [k, items] of mapa.entries()) {
    items.sort((a, b) => rango(a.urgency) - rango(b.urgency))
    grupos.push({ key: k === SIN_GRUPO ? null : k, items })
  }

  grupos.sort((a, b) => {
    if (a.key === null) return 1
    if (b.key === null) return -1
    const ua = rango(a.items[0]?.urgency)
    const ub = rango(b.items[0]?.urgency)
    if (ua !== ub) return ua - ub
    return b.items.length - a.items.length
  })

  return grupos
}
