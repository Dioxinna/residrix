import { createHmac, timingSafeEqual } from 'node:crypto'
import { normalizePhone } from './client'

/**
 * Meta firma el cuerpo con HMAC-SHA256 del app secret, en la cabecera
 * `X-Hub-Signature-256` con el prefijo «sha256=». Hay que firmar el cuerpo
 * crudo: si se pasa por JSON.parse y se vuelve a serializar, la firma ya no
 * cuadra.
 */
export function verifyMetaSignature(
  rawBody: string,
  header: string | null,
  appSecret: string,
): boolean {
  if (!header?.startsWith('sha256=')) return false

  const expected = createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex')
  const received = header.slice('sha256='.length)

  const a = Buffer.from(received, 'utf8')
  const b = Buffer.from(expected, 'utf8')
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export interface IncomingWhatsAppMessage {
  externalId: string
  from: string
  to: string | null
  body: string
  mediaIds: string[]
  /**
   * Notas de voz. Aparte de mediaIds porque no se guardan como foto: se
   * transcriben y lo que queda es el texto.
   */
  audioIds: string[]
  senderName: string | null
  /** Id del botón pulsado, cuando el vecino responde a una pregunta nuestra. */
  buttonId: string | null
}

interface WhatsAppValue {
  metadata?: { display_phone_number?: string; phone_number_id?: string }
  contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>
  messages?: Array<{
    id?: string
    from?: string
    type?: string
    text?: { body?: string }
    image?: { id?: string; caption?: string }
    document?: { id?: string; caption?: string; filename?: string }
    audio?: { id?: string; voice?: boolean }
    voice?: { id?: string }
    interactive?: {
      type?: string
      button_reply?: { id?: string; title?: string }
      list_reply?: { id?: string; title?: string }
    }
  }>
  statuses?: WhatsAppStatus[]
}

/**
 * El acuse de estado de un mensaje que mandamos nosotros. Llega en el mismo
 * webhook que lo entrante, en `statuses` en vez de en `messages`.
 */
interface WhatsAppStatus {
  id?: string
  status?: string
  recipient_id?: string
  errors?: Array<{
    code?: number
    title?: string
    message?: string
    error_data?: { details?: string }
  }>
}

interface WhatsAppWebhookBody {
  object?: string
  entry?: Array<{ changes?: Array<{ field?: string; value?: WhatsAppValue }> }>
}

/**
 * Aplana el payload de Meta, que viene en tres niveles de anidamiento y
 * puede traer varios mensajes en una sola entrega. Los eventos de estado
 * (entregado, leído) no traen `messages` y se caen solos.
 */
export function parseIncomingMessages(payload: unknown): IncomingWhatsAppMessage[] {
  if (typeof payload !== 'object' || payload === null) return []
  const body = payload as WhatsAppWebhookBody
  const salida: IncomingWhatsAppMessage[] = []

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value
      if (!value?.messages?.length) continue

      const to = value.metadata?.display_phone_number
        ? normalizePhone(value.metadata.display_phone_number)
        : null

      for (const msg of value.messages) {
        if (!msg.id || !msg.from) continue

        const from = normalizePhone(msg.from)
        const contacto = value.contacts?.find((c) => normalizePhone(c.wa_id ?? '') === from)

        const mediaIds = [msg.image?.id, msg.document?.id].filter(
          (v): v is string => typeof v === 'string',
        )
        // WhatsApp manda las notas de voz como `audio`, y los audios
        // reenviados desde otra app también.
        const audioIds = [msg.audio?.id, msg.voice?.id].filter(
          (v): v is string => typeof v === 'string',
        )

        // Respuesta a una pregunta nuestra. El id lo pusimos nosotros al
        // mandar los botones; el título es lo que vio el vecino y sirve
        // como texto del mensaje.
        const respuesta = msg.interactive?.button_reply ?? msg.interactive?.list_reply
        const buttonId = typeof respuesta?.id === 'string' ? respuesta.id : null

        salida.push({
          externalId: msg.id,
          from,
          to,
          // Una foto sin pie deja el cuerpo vacío: lo resolvemos al
          // construir la incidencia, no aquí.
          body:
            msg.text?.body ??
            msg.image?.caption ??
            msg.document?.caption ??
            respuesta?.title ??
            '',
          mediaIds,
          audioIds,
          senderName: contacto?.profile?.name ?? null,
          buttonId,
        })
      }
    }
  }

  return salida
}

/**
 * El código con el que Meta dice que ha descartado un mensaje por pacing de
 * cartera: lo aceptó en el POST, lo retuvo, y al final no lo entregó. No hay
 * ninguna otra señal de que eso ha pasado.
 */
export const META_PACING_DROP = 135000

export type WhatsAppDeliveryStatus = 'sent' | 'delivered' | 'read' | 'failed'

export interface WhatsAppStatusUpdate {
  /** El `wamid` que devolvió el envío. */
  wamid: string
  status: WhatsAppDeliveryStatus
  errorCode: number | null
  errorDetail: string | null
}

const ESTADOS: WhatsAppDeliveryStatus[] = ['sent', 'delivered', 'read', 'failed']

/**
 * Los acuses de estado del payload.
 *
 * Meta manda también estados que no dicen nada del envío (`deleted`,
 * `warning` por una plantilla que va a caducar) y los reentrega todos
 * varias veces; aquí se quedan solo los cuatro que describen la entrega, y
 * de los duplicados se encarga quien los aplica.
 */
export function parseStatusUpdates(payload: unknown): WhatsAppStatusUpdate[] {
  if (typeof payload !== 'object' || payload === null) return []
  const body = payload as WhatsAppWebhookBody
  const salida: WhatsAppStatusUpdate[] = []

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const st of change.value?.statuses ?? []) {
        if (!st.id || !st.status) continue
        const status = st.status as WhatsAppDeliveryStatus
        if (!ESTADOS.includes(status)) continue

        const error = st.errors?.[0]
        salida.push({
          wamid: st.id,
          status,
          errorCode: typeof error?.code === 'number' ? error.code : null,
          // `details` es la frase larga y útil («Message failed to send
          // because of pacing»); el título es genérico.
          errorDetail: error?.error_data?.details ?? error?.message ?? error?.title ?? null,
        })
      }
    }
  }

  return salida
}
