/**
 * Alquileres: lo que se puede calcular sin tocar base de datos ni red.
 *
 * Los importes viven en céntimos, como los de Stripe, para no arrastrar
 * errores de coma flotante en algo que acaba en una liquidación.
 */

export type LeaseStatus = 'draft' | 'active' | 'ended'

export const LEASE_STATUS_LABEL: Record<LeaseStatus, string> = {
  draft: 'Borrador',
  active: 'Vigente',
  ended: 'Terminado',
}

export type IncidenceScope = 'community' | 'rental'

export const SCOPE_LABEL: Record<IncidenceScope, string> = {
  community: 'Comunidad',
  rental: 'Alquiler',
}

const EUROS = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
})

export function formatCents(cents: number | null | undefined): string {
  if (typeof cents !== 'number' || !Number.isFinite(cents)) return '—'
  return EUROS.format(cents / 100)
}

/**
 * Lo que el administrador teclea («750», «750,50», «1.200,00 €») a
 * céntimos. Devuelve null si no se entiende, para que el formulario avise
 * en vez de guardar un cero silencioso.
 */
export function parseEurosToCents(entrada: string): number | null {
  const limpio = entrada.trim().replace(/[€\s]/g, '')
  if (!limpio) return null

  // Formato español: el punto separa miles y la coma los decimales.
  const normalizado = limpio.replace(/\./g, '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) return null

  const euros = Number(normalizado)
  if (!Number.isFinite(euros)) return null
  return Math.round(euros * 100)
}

/**
 * Un contrato está vigente hoy si su estado lo dice y la fecha cae dentro.
 * El estado se lleva a mano, así que puede quedarse atrás: esto es lo que
 * permite avisar de que un contrato marcado como vigente ya ha vencido.
 */
export function hasExpired(
  lease: { status: string; ends_on: string | null },
  hoy: Date = new Date(),
): boolean {
  if (lease.status !== 'active' || !lease.ends_on) return false
  const fin = new Date(`${lease.ends_on}T23:59:59Z`)
  if (Number.isNaN(fin.getTime())) return false
  return fin.getTime() < hoy.getTime()
}
