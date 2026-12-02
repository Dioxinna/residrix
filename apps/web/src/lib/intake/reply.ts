import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { sendWhatsAppText } from '@/lib/whatsapp/client'
import { sendEmailReply } from '@/lib/email/client'

type Service = SupabaseClient<Database>

/**
 * Responde a quien abrió una incidencia desde fuera de la app, cuando no
 * tiene cuenta y por tanto no hay a quién mandarle un push ni un correo.
 *
 * Devuelve true si el aviso salió. Falso incluye el caso normal de que la
 * incidencia naciera dentro de la app: ahí notifica `dispatch()`.
 *
 * Aviso sobre WhatsApp: el texto libre solo vale dentro de las 24 h desde el
 * último mensaje del usuario. Pasada esa ventana Meta lo rechaza y hace
 * falta una plantilla aprobada. Por correo no hay esa limitación.
 */
export async function notifyExternalReporter(
  incidence: { external_contact_id: string | null },
  texto: string,
  supabase: Service,
): Promise<boolean> {
  if (!incidence.external_contact_id) return false

  const { data: canal } = await supabase
    .from('contact_channels')
    .select('kind, identifier')
    .eq('id', incidence.external_contact_id)
    .maybeSingle()

  if (!canal) return false

  if (canal.kind === 'whatsapp') {
    return sendWhatsAppText(canal.identifier, texto)
  }

  if (canal.kind === 'email') {
    // Por correo no hay ventana de 24 h ni plantillas que aprobar, así
    // que un cambio de estado días después sí le llega.
    return sendEmailReply(canal.identifier, 'Novedades sobre tu aviso', texto)
  }

  return false
}
