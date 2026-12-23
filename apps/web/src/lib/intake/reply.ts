import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { sendWhatsAppText, sendWhatsAppTemplate } from '@/lib/whatsapp/client'
import { sendEmailReply } from '@/lib/email/client'
import { needsTemplate } from '@/lib/whatsapp/window'
import { recordTemplateSend } from '@/lib/whatsapp/delivery'

type Service = SupabaseClient<Database>

/**
 * La plantilla de utilidad aprobada en Meta. Dos parámetros: el número
 * del aviso y la novedad.
 *
 * Tiene que existir con este nombre y en este idioma en el panel de
 * WhatsApp; si no, Meta responde 400 y el aviso no sale. Darla de alta es
 * un trámite con aprobación de por medio, no algo que el código pueda
 * resolver solo.
 */
export const TEMPLATE_AVISO = 'aviso_actualizado'

export interface ExternalNotice {
  /** Lo que se manda dentro de la ventana de 24 h, tal cual. */
  texto: string
  /** Número del aviso, primer parámetro de la plantilla. */
  reference: number
  /** La novedad en una frase, segundo parámetro. */
  novedad: string
}

/**
 * Responde a quien abrió una incidencia desde fuera de la app, cuando no
 * tiene cuenta y por tanto no hay a quién mandarle un push ni un correo.
 *
 * Devuelve true si el aviso salió. False incluye el caso normal de que la
 * incidencia naciera dentro de la app: ahí notifica `dispatch()`.
 *
 * Por WhatsApp hay dos formas de escribir y la elección no es opcional:
 * texto libre dentro de las 24 h desde el último mensaje del vecino, y
 * plantilla aprobada fuera. Se decide por la fecha de ese último mensaje
 * y no por el error de Meta, para no gastar un intento fallido en cada
 * aviso. Por correo no hay ventana ninguna.
 */
export async function notifyExternalReporter(
  incidence: { id: string; firm_id: string; external_contact_id: string | null },
  aviso: ExternalNotice,
  supabase: Service,
): Promise<boolean> {
  const canales = await reportersOf(incidence, supabase)
  if (canales.length === 0) return false

  // Uno solo que salga ya cuenta: el administrador no tiene que enterarse
  // de que al tercer vecino se le cayó el envío, eso va al log.
  let alguno = false
  for (const canal of canales) {
    const salida = await notifyChannel(canal, incidence, aviso, supabase)
    if (salida) alguno = true
  }
  return alguno
}

/**
 * Todos los que han avisado de esta incidencia desde fuera. La 031 metió
 * `incidence_reporters` porque un mismo problema lo cuentan varios vecinos
 * y todos tienen que enterarse; `external_contact_id` sigue siendo el
 * primero y se mantiene como respaldo por si la fila del backfill faltara.
 */
async function reportersOf(
  incidence: { id: string; external_contact_id: string | null },
  supabase: Service,
): Promise<{ kind: string; identifier: string }[]> {
  const { data } = await supabase
    .from('incidence_reporters')
    .select('contact_channels(kind, identifier)')
    .eq('incidence_id', incidence.id)

  const canales = (data ?? [])
    .map((r) => r.contact_channels as { kind: string; identifier: string } | null)
    .filter((c): c is { kind: string; identifier: string } => c !== null)

  if (canales.length > 0) return canales

  if (!incidence.external_contact_id) return []

  const { data: canal } = await supabase
    .from('contact_channels')
    .select('kind, identifier')
    .eq('id', incidence.external_contact_id)
    .maybeSingle()

  return canal ? [canal] : []
}

async function notifyChannel(
  canal: { kind: string; identifier: string },
  incidence: { id: string; firm_id: string },
  aviso: ExternalNotice,
  supabase: Service,
): Promise<boolean> {
  if (canal.kind === 'email') {
    return sendEmailReply(canal.identifier, 'Novedades sobre tu aviso', aviso.texto)
  }

  if (canal.kind !== 'whatsapp') return false

  const { data: ultimo } = await supabase
    .from('intake_messages')
    .select('received_at')
    .eq('source', 'whatsapp')
    .eq('from_identifier', canal.identifier)
    .order('received_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (needsTemplate(ultimo?.received_at)) {
    const salida = await sendWhatsAppTemplate(canal.identifier, TEMPLATE_AVISO, [
      String(aviso.reference),
      aviso.novedad,
    ])
    if (!salida.ok) {
      console.warn(
        `[intake/reply] fuera de ventana y la plantilla «${TEMPLATE_AVISO}» no salió. ` +
          '¿Está aprobada en Meta?',
      )
    }

    // Que Meta lo acepte no quiere decir que lo entregue: puede descartarlo
    // por pacing y decirlo solo por webhook. Esta fila es con lo que se casa
    // ese acuse, y un fallo acaba anotado en el hilo de la incidencia.
    await recordTemplateSend(supabase, {
      firmId: incidence.firm_id,
      kind: 'incidence_update',
      incidenceId: incidence.id,
      template: TEMPLATE_AVISO,
      toIdentifier: canal.identifier,
      wamid: salida.messageId,
      ok: salida.ok,
    })

    return salida.ok
  }

  return sendWhatsAppText(canal.identifier, aviso.texto)
}
