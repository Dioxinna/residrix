import { bodyFromEmail } from './inbound'

const API = 'https://api.resend.com'

export interface ReceivedEmail {
  body: string
  subject: string
  /**
   * Resultado de SPF, DKIM y DMARC tal y como los calculó el servidor que
   * recibió el correo, no los que dijera la cabecera. Es la diferencia
   * entre fiarse del remitente y no poder.
   */
  authenticated: boolean
  authDetail: string
}

interface RetrieveResponse {
  subject?: string
  text?: string | null
  html?: string | null
  authentication?: {
    spf?: string
    dkim?: string
    dmarc?: string
  } | null
}

/**
 * El webhook de Resend trae solo metadatos: el cuerpo se pide aparte.
 * Devuelve null si no se puede, y quien llama deja el mensaje pendiente
 * en vez de crear una incidencia vacía.
 */
export async function fetchReceivedEmail(emailId: string): Promise<ReceivedEmail | null> {
  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.error('[email] RESEND_API_KEY sin configurar: no se puede leer el correo')
    return null
  }

  try {
    const res = await fetch(`${API}/emails/receiving/${emailId}`, {
      headers: { Authorization: `Bearer ${key}` },
    })
    if (!res.ok) {
      console.error(`[email] no se pudo leer ${emailId}: ${res.status}`)
      return null
    }

    const data = (await res.json()) as RetrieveResponse
    const auth = data.authentication ?? null

    // Un «De:» se falsifica escribiéndolo. Lo único que impide que
    // cualquiera abra incidencias en nombre de un vecino es que el correo
    // venga autenticado, así que esto decide si nos fiamos de la
    // dirección para atribuirlo.
    const dmarc = auth?.dmarc ?? 'unknown'
    const dkim = auth?.dkim ?? 'unknown'
    const spf = auth?.spf ?? 'unknown'
    const authenticated = dmarc === 'pass' || (dkim === 'pass' && spf === 'pass')

    return {
      body: bodyFromEmail(data.text ?? null, data.html ?? null),
      subject: data.subject ?? '',
      authenticated,
      authDetail: `spf=${spf} dkim=${dkim} dmarc=${dmarc}`,
    }
  } catch (err) {
    console.error(`[email] ${emailId} falló:`, err)
    return null
  }
}

/**
 * Respuesta al remitente de un correo entrante. Sin ventana de 24 h ni
 * plantillas que aprobar: aquí no hay más límite que el buen gusto.
 */
export async function sendEmailReply(
  to: string,
  subject: string,
  texto: string,
): Promise<boolean> {
  const key = process.env.RESEND_API_KEY
  const from = process.env.RESEND_FROM
  if (!key || !from) {
    console.warn('[email] sin configurar: no se responde')
    return false
  }

  try {
    const res = await fetch(`${API}/emails`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to, subject, text: texto }),
    })
    if (!res.ok) {
      console.error(`[email] respuesta ${res.status}:`, (await res.text()).slice(0, 300))
      return false
    }
    return true
  } catch (err) {
    console.error('[email] respuesta falló:', err)
    return false
  }
}
