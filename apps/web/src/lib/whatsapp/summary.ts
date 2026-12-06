/**
 * Resumen de entrega de un comunicado, para la pantalla.
 *
 * Las cuatro cuentas separan lo que antes era una sola palabra, «enviado»:
 * lo que Meta todavía no ha contestado, lo que consta en el teléfono, y lo
 * que no llegó —con el descarte por pacing aparte, porque no es un número
 * que no existe: es WhatsApp limitándonos a nosotros, y la respuesta es
 * volver a mandarlo o llamar, no corregir el teléfono del vecino.
 */

export interface DeliveryRow {
  status: string
  error_code: number | null
}

export interface DeliverySummary {
  total: number
  /** `delivered` y `read`: consta en el teléfono del vecino. */
  entregados: number
  /** `accepted` y `sent`: Meta lo tiene y todavía no ha dicho nada más. */
  enCamino: number
  /** `failed`, cualquiera que sea el motivo. */
  fallidos: number
  /** De los fallidos, los que WhatsApp descartó sin entregar (135000). */
  descartados: number
}

export const PACING_DROP = 135000

export function summarize(filas: DeliveryRow[]): DeliverySummary {
  const resumen: DeliverySummary = {
    total: filas.length,
    entregados: 0,
    enCamino: 0,
    fallidos: 0,
    descartados: 0,
  }

  for (const f of filas) {
    if (f.status === 'delivered' || f.status === 'read') resumen.entregados++
    else if (f.status === 'failed') {
      resumen.fallidos++
      if (f.error_code === PACING_DROP) resumen.descartados++
    } else resumen.enCamino++
  }

  return resumen
}

/**
 * La frase que ve el administrador. Nunca dice «enviado a 12»: mientras Meta
 * no conteste, lo honesto es decir que están en camino.
 */
export function deliveryLabel(r: DeliverySummary): string {
  if (r.total === 0) return 'No salió por WhatsApp: ningún teléfono vinculado.'

  const partes: string[] = []
  if (r.entregados > 0) partes.push(`${r.entregados} entregados`)
  if (r.enCamino > 0) partes.push(`${r.enCamino} en camino`)
  if (r.fallidos > 0) {
    partes.push(
      r.descartados === r.fallidos
        ? `${r.fallidos} descartados por WhatsApp`
        : `${r.fallidos} sin entregar`,
    )
  }

  return `WhatsApp: ${partes.join(' · ')} de ${r.total}.`
}
