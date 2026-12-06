// Cliente de la WhatsApp Cloud API de Meta. Si las env vars no están
// configuradas, enviar es un noop que loggea: así se puede desplegar la
// recepción antes de tener el número verificado.
//
// Provisión: Meta Business → WhatsApp → API Setup. Hacen falta:
//   WHATSAPP_PHONE_NUMBER_ID    id del número emisor (no el teléfono)
//   WHATSAPP_ACCESS_TOKEN       token permanente del usuario de sistema
//   WHATSAPP_APP_SECRET         para verificar la firma de lo entrante
//   WHATSAPP_VERIFY_TOKEN       cadena que elegimos, para el alta del webhook

const GRAPH_VERSION = 'v23.0'

export function whatsappConfigured(): boolean {
  return !!(process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN)
}

/**
 * Meta identifica al remitente con `wa_id`: dígitos, sin «+» ni separadores.
 * Guardamos esa misma forma para que el identificador del canal y lo que
 * llega por el webhook sean comparables sin normalizar en cada consulta.
 */
export function normalizePhone(value: string): string {
  return value.replace(/\D/g, '')
}

/**
 * Mensaje de texto libre. Solo vale dentro de la ventana de 24 h desde el
 * último mensaje del usuario; fuera de ella Meta lo rechaza y hay que usar
 * una plantilla aprobada. Devuelve false en vez de lanzar: el aviso es
 * accesorio y no debe tumbar el flujo que lo invoca.
 */
export async function sendWhatsAppText(to: string, body: string): Promise<boolean> {
  return send(to, { type: 'text', text: { preview_url: false, body } })
}

/** Título de botón, tal como lo exige Meta: 20 caracteres como mucho. */
export const BUTTON_TITLE_MAX = 20

export interface WhatsAppButton {
  id: string
  title: string
}

/**
 * Pregunta con botones de respuesta rápida. Meta admite tres como máximo y
 * recorta sin avisar los títulos de más de 20 caracteres, así que se
 * recortan aquí para que lo que se ve sea lo que se mandó.
 *
 * Sigue siendo mensaje libre: fuera de la ventana de 24 h Meta lo rechaza
 * igual que un texto.
 */
export async function sendWhatsAppButtons(
  to: string,
  body: string,
  buttons: WhatsAppButton[],
): Promise<boolean> {
  if (buttons.length === 0 || buttons.length > 3) {
    console.error('[whatsapp] botones: hacen falta entre 1 y 3, llegaron', buttons.length)
    return false
  }

  return send(to, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: body },
      action: {
        buttons: buttons.map((b) => ({
          type: 'reply',
          reply: { id: b.id, title: b.title.slice(0, BUTTON_TITLE_MAX) },
        })),
      },
    },
  })
}

/**
 * Lo que devuelve un envío. `messageId` es el `wamid` que asigna Meta, y es
 * la única forma de casar después el webhook de estado con lo que salió:
 * un mensaje iniciado por el negocio puede aceptarse aquí y descartarlo
 * Meta más tarde por pacing, y eso solo llega como webhook.
 */
export interface WhatsAppSendResult {
  ok: boolean
  messageId: string | null
}

/**
 * Plantilla de utilidad, la única forma de escribir fuera de la ventana
 * de 24 h. El nombre y el idioma tienen que coincidir con los de una
 * plantilla aprobada en el panel de Meta: si no existe, Meta responde 400
 * y esto devuelve `ok: false`, igual que cualquier otro fallo de envío.
 *
 * Los parámetros van en orden y rellenan los {{1}}, {{2}}… del cuerpo.
 */
export async function sendWhatsAppTemplate(
  to: string,
  nombre: string,
  parametros: string[],
  idioma = 'es',
): Promise<WhatsAppSendResult> {
  return post(to, {
    type: 'template',
    template: {
      name: nombre,
      language: { code: idioma },
      components: parametros.length
        ? [
            {
              type: 'body',
              parameters: parametros.map((p) => ({ type: 'text', text: p })),
            },
          ]
        : [],
    },
  })
}

/** Fila de lista: Meta corta el título a 24 y la descripción a 72. */
export const ROW_TITLE_MAX = 24
export const ROW_DESCRIPTION_MAX = 72

export interface WhatsAppRow {
  id: string
  title: string
  description?: string
}

/**
 * Lista desplegable, para cuando las opciones no caben en tres botones.
 * Admite hasta diez filas; de ahí no pasa Meta.
 */
export async function sendWhatsAppList(
  to: string,
  body: string,
  botonTexto: string,
  rows: WhatsAppRow[],
): Promise<boolean> {
  if (rows.length === 0 || rows.length > 10) {
    console.error('[whatsapp] lista: hacen falta entre 1 y 10 filas, llegaron', rows.length)
    return false
  }

  return send(to, {
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: body },
      action: {
        button: botonTexto.slice(0, BUTTON_TITLE_MAX),
        sections: [
          {
            title: 'Opciones',
            rows: rows.map((r) => ({
              id: r.id,
              title: r.title.slice(0, ROW_TITLE_MAX),
              ...(r.description
                ? { description: r.description.slice(0, ROW_DESCRIPTION_MAX) }
                : {}),
            })),
          },
        ],
      },
    },
  })
}

/**
 * Lo mismo, cuando quien llama solo quiere saber si salió. Los textos
 * libres y los botones van dentro de la ventana de 24 h y no se auditan:
 * ahí hay una conversación abierta y el vecino acaba de escribir.
 */
async function send(to: string, payload: Record<string, unknown>): Promise<boolean> {
  return (await post(to, payload)).ok
}

/**
 * El envío en sí. Devuelve `ok: false` en vez de lanzar: el aviso es
 * accesorio y no debe tumbar el flujo que lo invoca.
 */
async function post(to: string, payload: Record<string, unknown>): Promise<WhatsAppSendResult> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID
  const token = process.env.WHATSAPP_ACCESS_TOKEN
  if (!phoneNumberId || !token) {
    console.warn('[whatsapp] sin configurar: no se envía nada')
    return { ok: false, messageId: null }
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: normalizePhone(to),
          ...payload,
        }),
      },
    )
    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      console.error(`[whatsapp] envío ${res.status}:`, detail.slice(0, 300))
      return { ok: false, messageId: null }
    }
    return { ok: true, messageId: await extractMessageId(res) }
  } catch (err) {
    console.error('[whatsapp] envío falló:', err)
    return { ok: false, messageId: null }
  }
}

/**
 * El `wamid` de la respuesta de Meta: `{ messages: [{ id }] }`. Un cuerpo
 * que no se pueda leer no invalida el envío —ya salió—, solo deja el
 * mensaje sin seguimiento de entrega, así que no se propaga como error.
 */
async function extractMessageId(res: Response): Promise<string | null> {
  try {
    const body = (await res.json()) as { messages?: Array<{ id?: string }> }
    const id = body.messages?.[0]?.id
    return typeof id === 'string' && id ? id : null
  } catch {
    return null
  }
}

/** Descarga un adjunto. Dos pasos: pedir la URL temporal, y bajarla con el token. */
export async function fetchWhatsAppMedia(
  mediaId: string,
): Promise<{ bytes: ArrayBuffer; mimeType: string } | null> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN
  if (!token) return null

  try {
    const metaRes = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${mediaId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!metaRes.ok) return null
    const meta = (await metaRes.json()) as { url?: string; mime_type?: string }
    if (!meta.url) return null

    // La URL de descarga también exige el token: no es pública.
    const fileRes = await fetch(meta.url, { headers: { Authorization: `Bearer ${token}` } })
    if (!fileRes.ok) return null

    return {
      bytes: await fileRes.arrayBuffer(),
      mimeType: meta.mime_type ?? 'application/octet-stream',
    }
  } catch (err) {
    console.error('[whatsapp] descarga de adjunto falló:', err)
    return null
  }
}
