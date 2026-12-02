import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Correo entrante por Resend.
 *
 * Dos cosas que marcan el diseño, las dos de su documentación:
 *
 *   - El webhook trae SOLO metadatos. Ni cuerpo, ni cabeceras, ni
 *     adjuntos: hay que pedirlos aparte. Es para que un adjunto grande no
 *     reviente el límite de cuerpo de una función serverless.
 *   - Lo firma con Svix, que no es el HMAC de Meta: la firma cubre
 *     `id.timestamp.cuerpo` y va en base64, no en hexadecimal.
 */

/** Tolerancia del reloj, como recomienda Svix. */
export const TIMESTAMP_TOLERANCE_MS = 5 * 60 * 1000

export interface InboundEmailEvent {
  emailId: string
  from: string
  to: string[]
  subject: string
  attachmentIds: string[]
}

/**
 * Verifica la firma de Svix. El secreto viene como `whsec_<base64>`, y lo
 * que se firma es el cuerpo crudo: parsearlo y volver a serializarlo la
 * rompe, igual que en el webhook de Meta.
 */
export function verifySvixSignature(
  rawBody: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  secret: string,
  ahora: number = Date.now(),
): boolean {
  const { id, timestamp, signature } = headers
  if (!id || !timestamp || !signature) return false

  // Sin ventana de tiempo, una petición interceptada vale para siempre.
  const t = Number(timestamp)
  if (!Number.isFinite(t)) return false
  if (Math.abs(ahora - t * 1000) > TIMESTAMP_TOLERANCE_MS) return false

  const clave = Buffer.from(secret.replace(/^whsec_/, ''), 'base64')
  const esperada = createHmac('sha256', clave)
    .update(`${id}.${timestamp}.${rawBody}`)
    .digest('base64')

  // La cabecera puede traer varias firmas separadas por espacio, porque
  // Svix rota secretos sin cortar la entrega.
  for (const parte of signature.split(' ')) {
    const [version, valor] = parte.split(',')
    if (version !== 'v1' || !valor) continue
    const a = Buffer.from(valor)
    const b = Buffer.from(esperada)
    if (a.length === b.length && timingSafeEqual(a, b)) return true
  }

  return false
}

interface ResendWebhookBody {
  type?: string
  data?: {
    email_id?: string
    from?: string
    to?: string[]
    subject?: string
    attachments?: Array<{ id?: string; content_type?: string }>
  }
}

/**
 * Saca lo que nos sirve del evento. Devuelve null para cualquier tipo que
 * no sea un correo recibido: por el mismo webhook entran los eventos de
 * envío (entregado, rebotado) y no son nada para la captura.
 */
export function parseInboundEvent(payload: unknown): InboundEmailEvent | null {
  if (typeof payload !== 'object' || payload === null) return null
  const body = payload as ResendWebhookBody
  if (body.type !== 'email.received') return null

  const data = body.data
  if (!data?.email_id || !data.from) return null

  return {
    emailId: data.email_id,
    from: data.from.trim().toLowerCase(),
    to: (data.to ?? []).map((t) => t.trim().toLowerCase()),
    subject: (data.subject ?? '').trim(),
    attachmentIds: (data.attachments ?? [])
      .filter((a) => typeof a.id === 'string' && (a.content_type ?? '').startsWith('image/'))
      .map((a) => a.id as string),
  }
}

/**
 * Marcas con las que los clientes de correo abren la cita del mensaje
 * anterior, o la firma. `-- ` en una línea suelta es el separador de
 * firma de toda la vida (RFC 3676): debajo va el nombre, el teléfono y a
 * veces un aviso legal de diez líneas, y nada de eso describe la avería.
 */
const CITA = [
  /^--\s*$/,
  /^-{2,}\s*mensaje original\s*-{2,}/i,
  /^-{2,}\s*original message\s*-{2,}/i,
  /^_{5,}$/,
  /^de:\s/i,
  /^from:\s/i,
  /^el .+ escribi[óo]:$/i,
  /^on .+ wrote:$/i,
  /^enviado desde mi /i,
  /^sent from my /i,
]

/**
 * Se queda con lo que ha escrito la persona y tira la cadena citada.
 *
 * Sin esto, responder «ya está arreglado» a un aviso arrastraría el hilo
 * entero: la descripción de la incidencia sería ilegible y la IA
 * clasificaría sobre el texto antiguo en vez de sobre el nuevo.
 */
export function stripQuotedReply(texto: string): string {
  const lineas = texto.replace(/\r\n/g, '\n').split('\n')
  const salida: string[] = []

  for (const linea of lineas) {
    const limpia = linea.trim()
    if (CITA.some((patron) => patron.test(limpia))) break
    // Una línea citada suelta no corta el mensaje —hay quien intercala
    // respuestas— pero tampoco se arrastra.
    if (limpia.startsWith('>')) continue
    salida.push(linea)
  }

  return salida.join('\n').trim()
}

/**
 * El cuerpo que usamos como descripción. Preferimos el texto plano; si el
 * correo solo trae HTML, se desnuda a lo bruto, que para clasificar una
 * avería sobra.
 */
export function bodyFromEmail(text: string | null, html: string | null): string {
  if (text?.trim()) return stripQuotedReply(text)
  if (!html?.trim()) return ''

  const plano = html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')

  return stripQuotedReply(plano)
}
