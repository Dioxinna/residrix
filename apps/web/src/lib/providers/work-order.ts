/**
 * El parte de trabajo que se le manda al proveedor.
 *
 * Es texto que sale del despacho hacia un tercero que nos va a facturar, así
 * que lleva solo datos: expediente, sitio, tipo y lo que escribió el vecino
 * tal cual. Nada de `ai_summary` ni de la respuesta sugerida — un resumen
 * generado que el proveedor lee como el encargo del administrador es
 * exactamente la clase de texto que no se puede mandar sin que alguien lo
 * haya leído antes.
 *
 * Puro a propósito: el formato del parte se prueba sin red ni base de datos,
 * y las dos rutas que lo envían (el botón y el automático) comparten letra.
 */

export const CATEGORY_WORK_LABEL: Record<string, string> = {
  plumbing: 'Fontanería',
  electricity: 'Electricidad',
  cleaning: 'Limpieza',
  elevator: 'Ascensor',
  structure: 'Estructura / albañilería',
  access: 'Accesos y cerraduras',
  noise: 'Ruidos',
  other: 'Sin clasificar',
}

export const URGENCY_WORK_LABEL: Record<string, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  critical: 'Crítica',
}

/** Lo que escribió el vecino puede ser una novela. El parte no lo es. */
export const MAX_DESCRIPCION = 1500

export interface WorkOrderInput {
  reference: number | null
  title: string
  description: string
  category: string
  urgency: string
  /** Nombre de la comunidad, o de la vivienda si es un alquiler suelto. */
  lugar: string
  address?: string | null
  /** Piso y puerta, cuando se sabe. Al fontanero le ahorra una llamada. */
  unit?: string | null
  /** Quién firma el parte: el despacho. */
  firmName: string
  /** Dónde contestar. Siempre una dirección real de una persona o del despacho. */
  replyTo: string
  /** Teléfono del despacho, si lo hay. */
  firmPhone?: string | null
  /** Automático o lo mandó alguien: el proveedor tiene derecho a saberlo. */
  trigger: 'manual' | 'auto_critical'
}

export interface WorkOrder {
  subject: string
  body: string
}

export function formatWorkReference(reference: number | null): string {
  return reference === null ? 'sin número' : `#${reference}`
}

function recortar(texto: string, max: number): string {
  const limpio = texto.trim()
  if (limpio.length <= max) return limpio
  return `${limpio.slice(0, max - 1).trimEnd()}…`
}

export function buildWorkOrder(input: WorkOrderInput): WorkOrder {
  const ref = formatWorkReference(input.reference)
  const categoria = CATEGORY_WORK_LABEL[input.category] ?? 'Sin clasificar'
  const urgencia = URGENCY_WORK_LABEL[input.urgency] ?? input.urgency

  const subject = `Parte de trabajo ${ref} · ${categoria} · ${input.lugar}`

  const lineas: string[] = [
    `Parte de trabajo ${ref}`,
    '',
    `Tipo: ${categoria}`,
    `Urgencia: ${urgencia}`,
    `Lugar: ${input.lugar}`,
  ]
  if (input.address) lineas.push(`Dirección: ${input.address}`)
  if (input.unit) lineas.push(`Vivienda: ${input.unit}`)

  lineas.push('', `Asunto: ${input.title.trim()}`, '', 'Descripción:', recortar(input.description, MAX_DESCRIPCION))

  lineas.push('', '—', `${input.firmName}`)
  if (input.firmPhone) lineas.push(`Teléfono: ${input.firmPhone}`)

  // Al proveedor no se le promete que su respuesta entra en el expediente,
  // porque no entra: el correo entrante abre un aviso nuevo, no se engancha
  // a este. Se le dice la verdad, que es que contesta a una persona.
  lineas.push(
    '',
    input.trigger === 'auto_critical'
      ? `Este parte ha salido automáticamente por estar clasificado como urgente. Responde a ${input.replyTo} para confirmar la visita o si no te corresponde.`
      : `Responde a ${input.replyTo} para confirmar la visita.`,
  )

  return { subject, body: lineas.join('\n') }
}
