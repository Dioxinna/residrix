/**
 * Solo para leerlo en pantalla: 34600112233 → +34 600 112 233.
 * Los últimos 9 dígitos son el número nacional y lo de delante el prefijo
 * de país, que es lo que vale para España. Para otros países el corte puede
 * no ser exacto, pero sigue siendo legible y nunca pierde dígitos.
 */
export function formatPhone(raw: string): string {
  if (!/^\d{9,15}$/.test(raw)) return raw

  const nacional = raw.length > 9 ? raw.slice(-9) : raw
  const prefijo = raw.slice(0, raw.length - nacional.length)
  const bloques = nacional.replace(/(\d{3})(?=\d)/g, '$1 ')

  return prefijo ? `+${prefijo} ${bloques}` : bloques
}

export function formatSender(source: string, identifier: string): string {
  return source === 'whatsapp' ? formatPhone(identifier) : identifier
}

/**
 * La referencia tal y como se le dice al vecino y como se enseña en
 * pantalla. Una sola función para que las dos cosas no se separen nunca.
 */
export function formatReference(reference: number | null | undefined): string {
  return typeof reference === 'number' ? `#${reference}` : ''
}

/**
 * El buscador del listado acepta «#1041», «1041» o texto. Devuelve el
 * número solo cuando la consulta entera es ese número: «portal 3» es una
 * búsqueda por texto, no la incidencia 3.
 */
export function referenceFromQuery(q: string): number | null {
  const limpio = q.trim().replace(/^#/, '')
  if (!/^\d{1,15}$/.test(limpio)) return null
  const n = Number(limpio)
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

/**
 * Cómo se nombra en pantalla a quien avisó desde fuera de la app. No tiene
 * cuenta, así que lo único seguro es su nombre de WhatsApp —si Meta lo
 * manda— y su número.
 */
export function formatExternalReporter(canal: {
  kind: string
  identifier: string
  display_name?: string | null
}): string {
  const contacto = formatSender(canal.kind, canal.identifier)
  const nombre = canal.display_name?.trim()
  return nombre ? `${nombre} · ${contacto}` : contacto
}
