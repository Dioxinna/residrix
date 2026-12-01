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
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID
  const token = process.env.WHATSAPP_ACCESS_TOKEN
  if (!phoneNumberId || !token) {
    console.warn('[whatsapp] sin configurar: no se envía nada')
    return false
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
          type: 'text',
          text: { preview_url: false, body },
        }),
      },
    )
    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      console.error(`[whatsapp] envío ${res.status}:`, detail.slice(0, 300))
      return false
    }
    return true
  } catch (err) {
    console.error('[whatsapp] envío falló:', err)
    return false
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
