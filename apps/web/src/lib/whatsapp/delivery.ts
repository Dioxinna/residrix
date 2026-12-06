/**
 * El libro de lo que sale por plantilla y lo que Meta dice después de ello.
 *
 * El agujero que tapa esto: un mensaje iniciado por el negocio se da por
 * enviado en cuanto el POST responde 200, pero Meta puede retenerlo por
 * pacing de cartera y acabar descartándolo. Un descarte no aparece en el
 * POST ni en ninguna consulta: solo llega como webhook de estado `failed`
 * con el código 135000, y sin guardar el `wamid` no hay nada con lo que
 * casarlo. Así que un corte de agua que nadie recibió quedaba apuntado
 * como enviado a toda la comunidad.
 *
 * Nada de esto reintenta por su cuenta. Volver a mandar un comunicado que
 * Meta descartó es una decisión del administrador, que es quien sabe si el
 * aviso sigue teniendo sentido tres horas después.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { META_PACING_DROP, type WhatsAppStatusUpdate } from './webhook'

type Service = SupabaseClient<Database>

export type SendStatus = 'accepted' | 'sent' | 'delivered' | 'read' | 'failed'

/**
 * Los acuses de Meta no llegan en orden: el `delivered` de un mensaje puede
 * entrar antes que su `sent`, y todos se reentregan varias veces. Sin un
 * orden, el segundo acuse haría retroceder al primero. `failed` gana a todo
 * porque es terminal: lo que no se entregó no se entrega luego.
 */
const RANGO: Record<SendStatus, number> = {
  accepted: 0,
  sent: 1,
  delivered: 2,
  read: 3,
  failed: 9,
}

/** Si el acuse que llega adelanta al estado que ya consta. */
export function avanza(actual: SendStatus, nuevo: SendStatus): boolean {
  return RANGO[nuevo] > RANGO[actual]
}

export interface RecordSendInput {
  firmId: string
  communityId?: string | null
  kind: 'announcement' | 'incidence_update'
  announcementId?: string | null
  incidenceId?: string | null
  template: string
  toIdentifier: string
  /** El `wamid`. Nulo cuando Meta rechazó el envío en el momento. */
  wamid: string | null
  /** False cuando el POST no salió: la fila nace fallida y no habrá webhook. */
  ok: boolean
}

/** Apunta un envío por plantilla. Nunca lanza: el libro no puede tumbar el aviso. */
export async function recordTemplateSend(
  supabase: Service,
  input: RecordSendInput,
): Promise<void> {
  const { error } = await supabase.from('whatsapp_sends').insert({
    firm_id: input.firmId,
    community_id: input.communityId ?? null,
    kind: input.kind,
    announcement_id: input.announcementId ?? null,
    incidence_id: input.incidenceId ?? null,
    template: input.template,
    to_identifier: input.toIdentifier,
    wamid: input.wamid,
    status: input.ok ? 'accepted' : 'failed',
    error_detail: input.ok ? null : 'Meta rechazó el envío.',
  })

  // 23505: el wamid ya estaba. Meta no los repite, pero un reintento
  // nuestro sí podría, y duplicar el libro sería peor que no apuntarlo.
  if (error && error.code !== '23505') {
    console.error('[whatsapp-delivery] no se pudo apuntar el envío:', error.message)
  }
}

export interface AppliedStatuses {
  actualizados: number
  descartados: number
  huerfanos: number
}

/**
 * Aplica los acuses de un webhook.
 *
 * Se leen las filas primero para no hacer retroceder un estado: un UPDATE a
 * secas dejaría en `sent` un mensaje que ya constaba entregado, porque el
 * acuse de `sent` puede llegar después.
 */
export async function applyStatusUpdates(
  supabase: Service,
  updates: WhatsAppStatusUpdate[],
): Promise<AppliedStatuses> {
  const resumen: AppliedStatuses = { actualizados: 0, descartados: 0, huerfanos: 0 }
  if (updates.length === 0) return resumen

  // Un mismo wamid puede traer dos acuses en la misma entrega: se queda el
  // más avanzado antes de tocar la base.
  const ultimos = new Map<string, WhatsAppStatusUpdate>()
  for (const u of updates) {
    const previo = ultimos.get(u.wamid)
    if (!previo || avanza(previo.status, u.status)) ultimos.set(u.wamid, u)
  }

  const { data: filas, error } = await supabase
    .from('whatsapp_sends')
    .select('id, wamid, status, kind, incidence_id')
    .in('wamid', [...ultimos.keys()])

  if (error) {
    console.error('[whatsapp-delivery] no se pudieron leer los envíos:', error.message)
    return resumen
  }

  const porWamid = new Map((filas ?? []).map((f) => [f.wamid, f]))
  resumen.huerfanos = ultimos.size - porWamid.size

  for (const [wamid, update] of ultimos) {
    const fila = porWamid.get(wamid)
    // Acuse de algo que no está en el libro: los textos libres de dentro de
    // la ventana no se apuntan, y los suyos llegan por aquí igual.
    if (!fila) continue
    if (!avanza(fila.status as SendStatus, update.status)) continue

    const { error: upError } = await supabase
      .from('whatsapp_sends')
      .update({
        status: update.status,
        error_code: update.errorCode,
        error_detail: update.errorDetail,
        updated_at: new Date().toISOString(),
      })
      .eq('id', fila.id)

    if (upError) {
      console.error('[whatsapp-delivery] no se pudo actualizar el estado:', upError.message)
      continue
    }
    resumen.actualizados++

    if (update.status === 'failed') {
      if (update.errorCode === META_PACING_DROP) resumen.descartados++
      // El cambio de estado de una incidencia no tiene pantalla donde
      // mirarse, así que se dice en el hilo: el administrador cree que el
      // vecino está avisado y no lo está.
      if (fila.kind === 'incidence_update' && fila.incidence_id) {
        await anotarFallo(supabase, fila.incidence_id, update)
      }
    }
  }

  if (resumen.descartados > 0) {
    console.warn(`[whatsapp-delivery] Meta descartó ${resumen.descartados} mensajes por pacing`)
  }

  return resumen
}

/** Por qué no llegó, en castellano, para el hilo y para la pantalla. */
export function failureText(errorCode: number | null, detalle: string | null): string {
  if (errorCode === META_PACING_DROP) {
    return 'WhatsApp lo descartó sin entregarlo (limita los mensajes que un número puede iniciar).'
  }
  if (errorCode === 131026) return 'Ese número no puede recibir mensajes de WhatsApp.'
  if (errorCode === 131047) return 'Fuera de la ventana de 24 h y sin plantilla que valga.'
  if (errorCode === 131049) return 'WhatsApp no lo entregó para no saturar al destinatario.'
  return detalle?.trim() || 'WhatsApp no lo entregó y no ha dicho por qué.'
}

async function anotarFallo(
  supabase: Service,
  incidenceId: string,
  update: WhatsAppStatusUpdate,
): Promise<void> {
  const { error } = await supabase.from('incidence_messages').insert({
    incidence_id: incidenceId,
    sender_id: null,
    content: `El aviso por WhatsApp no le llegó. ${failureText(update.errorCode, update.errorDetail)}`,
    is_internal: true,
  })
  if (error) console.error('[whatsapp-delivery] no se pudo anotar el fallo:', error.message)
}
