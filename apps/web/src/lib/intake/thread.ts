/**
 * Decide si un mensaje entrante abre una incidencia nueva o continúa una
 * abierta. Pura: no toca base de datos ni red, para poder probarla.
 */

export interface OpenIncidence {
  id: string
  title: string
  created_at: string | null
}

/** Una conversación de WhatsApp se da por cerrada pasado este tiempo. */
export const THREAD_WINDOW_MS = 24 * 60 * 60 * 1000

/**
 * Regla de respaldo, la que se usa cuando la IA no está disponible o
 * devuelve algo que no encaja: si el remitente tiene una incidencia abierta
 * de hace menos de 24 h, lo que escribe es continuación de esa; si no, es
 * una incidencia nueva.
 *
 * Se equivoca cuando alguien reporta dos problemas distintos el mismo día.
 * Es el error barato: queda un mensaje en el hilo equivocado, que el
 * administrador ve y puede separar. Al revés —abrir incidencias nuevas por
 * cada «gracias»— ensucia el tablero y dispara notificaciones.
 */
export function fallbackThreadTarget(
  abiertas: OpenIncidence[],
  ahora: number = Date.now(),
): string | null {
  let mejor: { id: string; t: number } | null = null

  for (const inc of abiertas) {
    if (!inc.created_at) continue
    const t = new Date(inc.created_at).getTime()
    if (Number.isNaN(t)) continue
    if (ahora - t > THREAD_WINDOW_MS) continue
    if (t > ahora) continue
    if (!mejor || t > mejor.t) mejor = { id: inc.id, t }
  }

  return mejor?.id ?? null
}

/**
 * Valida lo que responde la IA contra las incidencias que de verdad existen.
 * Un id inventado, o uno que no es del remitente, se descarta: devolvemos
 * null y el llamante cae en la regla de respaldo.
 */
export function validateThreadChoice(
  elegido: string | null | undefined,
  abiertas: OpenIncidence[],
): string | null {
  if (!elegido) return null
  return abiertas.some((i) => i.id === elegido) ? elegido : null
}

/**
 * Título para una incidencia nacida de un mensaje suelto. La IA da uno
 * mejor después, pero la fila se crea antes de llamarla.
 */
export function provisionalTitle(body: string): string {
  const limpio = body.replace(/\s+/g, ' ').trim()
  if (!limpio) return 'Incidencia recibida por WhatsApp'
  if (limpio.length <= 60) return limpio
  const corte = limpio.slice(0, 60)
  const espacio = corte.lastIndexOf(' ')
  return `${espacio > 30 ? corte.slice(0, espacio) : corte}…`
}
