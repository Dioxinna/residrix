/**
 * La ventana de servicio de WhatsApp.
 *
 * Meta solo deja mandar texto libre durante las 24 h siguientes al último
 * mensaje del usuario. Fuera de esa ventana lo rechaza con el error
 * 131047 y hace falta una plantilla aprobada.
 *
 * Hasta ahora el síntoma era silencioso: un cambio de estado tres días
 * después no llegaba y nadie se enteraba, porque el envío devuelve false
 * y el aviso es accesorio.
 */

export const SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000

/**
 * Si hay que usar plantilla en vez de texto libre. Se decide por la fecha
 * del último mensaje del vecino, no por el error de Meta: así no se gasta
 * un intento fallido en cada aviso, y es comprobable sin red.
 *
 * Sin fecha —un canal que el despacho dio de alta a mano y al que el
 * vecino no ha escrito nunca— también toca plantilla: nunca hubo ventana.
 */
export function needsTemplate(
  lastInboundAt: string | Date | null | undefined,
  ahora: number = Date.now(),
): boolean {
  if (!lastInboundAt) return true

  const t = lastInboundAt instanceof Date ? lastInboundAt.getTime() : Date.parse(lastInboundAt)
  if (Number.isNaN(t)) return true

  // Un reloj adelantado no debe abrir una ventana que no existe.
  if (t > ahora) return true

  return ahora - t >= SERVICE_WINDOW_MS
}

/**
 * Cuánto queda de ventana, en minutos, para poder decirlo en pantalla.
 * Cero cuando ya está cerrada.
 */
export function windowMinutesLeft(
  lastInboundAt: string | Date | null | undefined,
  ahora: number = Date.now(),
): number {
  if (needsTemplate(lastInboundAt, ahora)) return 0
  const t = lastInboundAt instanceof Date ? lastInboundAt.getTime() : Date.parse(lastInboundAt as string)
  return Math.max(0, Math.floor((SERVICE_WINDOW_MS - (ahora - t)) / 60000))
}
