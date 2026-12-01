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
