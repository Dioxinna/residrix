'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

/**
 * Cuántos avisos esperan en Entrada.
 *
 * Se pide después de pintar y no en el servidor: el cálculo son seis
 * consultas y no vale la pena retrasar cada navegación del panel por un
 * número. Hasta que llega, no se enseña nada — una insignia que parpadea de
 * «0» a «4» es peor que una que aparece tarde.
 */
export function PendingBadge() {
  const [count, setCount] = useState<number | null>(null)
  const pathname = usePathname()

  useEffect(() => {
    let vivo = true
    fetch('/api/intake/pending-count')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (vivo && typeof d?.count === 'number') setCount(d.count)
      })
      .catch(() => {})
    return () => {
      vivo = false
    }
    // Al salir de Entrada el administrador acaba de vincular o descartar
    // algo, así que el número de antes ya no vale.
  }, [pathname])

  if (!count) return null

  return (
    <span
      aria-label={`${count} pendiente${count === 1 ? '' : 's'}`}
      className="min-w-5 px-1.5 text-center text-[10px] font-bold leading-5 rounded-full bg-brand text-white"
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}
