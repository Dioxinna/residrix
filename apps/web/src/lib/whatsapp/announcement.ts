/**
 * Comunicados por WhatsApp.
 *
 * Hasta ahora un comunicado solo llegaba a los vecinos con cuenta, por push
 * y por correo. Pero el producto entra por WhatsApp justamente porque el
 * vecino no se registra, así que avisar a la comunidad llegaba a la minoría
 * que menos lo necesita.
 *
 * Va siempre por plantilla, nunca como texto libre. Un comunicado es un
 * mensaje que el vecino no ha pedido y casi nadie estará dentro de la
 * ventana de 24 horas; mirar la ventana caso por caso solo serviría para
 * que a unos les llegase y a otros no, sin que nadie supiera por qué.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { normalizePhone, sendWhatsAppTemplate, whatsappConfigured } from './client'
import { recordTemplateSend } from './delivery'

/**
 * La plantilla con la que sale el comunicado.
 *
 * Hubo dos intentos. `comunicado_comunidad` (id 1684815796682345) Meta la
 * reclasificó a MARKETING, que cuesta más por mensaje y, peor, respeta la
 * baja de marketing del destinatario: un vecino que la tenga puesta no se
 * enteraría de un corte de agua. Y una vez clasificada no se puede cambiar
 * de categoría.
 *
 * `aviso_finca` es el segundo intento, redactado para que el clasificador
 * lo lea como utilidad: anclado en «tu vivienda» y en un hecho que afecta
 * al que lo recibe, sin la palabra «comunicado», que suena a boletín. Las
 * dos tienen los mismos tres huecos y en el mismo orden, así que cambiar de
 * una a otra es cambiar esta línea.
 */
export const TEMPLATE_COMUNICADO = 'aviso_finca'

/** La que quedó en MARKETING, por si la otra no pasa la revisión. */
export const TEMPLATE_COMUNICADO_FALLBACK = 'comunicado_comunidad'

/**
 * Lo que ocupa el texto fijo de la plantilla. El cuerpo renderizado no puede
 * pasar de 1024 caracteres, así que los tres huecos se reparten lo que
 * queda con holgura.
 */
export const MAX_COMUNIDAD = 60
export const MAX_TITULO = 120
export const MAX_CUERPO = 700

/**
 * Un parámetro de plantilla no admite saltos de línea, tabulaciones ni
 * cuatro espacios seguidos: Meta rechaza el envío entero. Un comunicado
 * escrito en el panel viene casi siempre con párrafos, así que aplanarlo no
 * es una precaución, es la diferencia entre que salga y que no.
 */
export function flattenParam(texto: string): string {
  return texto.replace(/\s+/g, ' ').trim()
}

function recortar(texto: string, max: number): string {
  const limpio = flattenParam(texto)
  if (limpio.length <= max) return limpio
  // Corta por la última palabra entera que quepa, dejando sitio al puntito.
  const cortado = limpio.slice(0, max - 1)
  const espacio = cortado.lastIndexOf(' ')
  return (espacio > max * 0.6 ? cortado.slice(0, espacio) : cortado).trimEnd() + '…'
}

export type AnnouncementSeverity = 'info' | 'warning' | 'urgent'

export interface AnnouncementParamsInput {
  communityName: string
  title: string
  body: string
  severity?: AnnouncementSeverity
}

/**
 * Los tres huecos de la plantilla, listos para mandar. La urgencia va en el
 * título porque la plantilla no tiene cabecera: si no, un corte de agua y
 * una felicitación de Navidad llegan exactamente iguales.
 */
export function announcementParams({
  communityName,
  title,
  body,
  severity = 'info',
}: AnnouncementParamsInput): [string, string, string] {
  const prefijo = severity === 'urgent' ? 'URGENTE: ' : severity === 'warning' ? 'Importante: ' : ''
  return [
    recortar(communityName, MAX_COMUNIDAD),
    recortar(prefijo + flattenParam(title), MAX_TITULO),
    recortar(body, MAX_CUERPO),
  ]
}

/**
 * Los teléfonos de una comunidad, sin repetir.
 *
 * Dos fuentes: los remitentes ya vinculados —que son los que escriben por
 * WhatsApp y puede que no tengan cuenta— y los perfiles con teléfono, que
 * son los registrados. Mirando solo la primera se quedarían fuera los
 * vecinos de siempre; mirando solo la segunda, los que llegaron por el QR.
 */
export async function whatsappRecipients(
  supabase: SupabaseClient<Database>,
  communityId: string,
): Promise<string[]> {
  const [canales, perfiles] = await Promise.all([
    supabase
      .from('contact_channels')
      .select('identifier')
      .eq('kind', 'whatsapp')
      .eq('community_id', communityId),
    supabase
      .from('profiles')
      .select('phone')
      .eq('community_id', communityId)
      .not('phone', 'is', null),
  ])

  const numeros = new Set<string>()
  for (const valor of [
    ...(canales.data ?? []).map((c) => c.identifier),
    ...(perfiles.data ?? []).map((p) => p.phone),
  ]) {
    const normalizado = normalizePhone(valor ?? '')
    if (normalizado) numeros.add(normalizado)
  }
  return [...numeros]
}

export interface AnnouncementSendResult {
  /**
   * Aceptados por Meta, que no es lo mismo que entregados: a partir de aquí
   * lo dicen los webhooks de estado sobre las filas de `whatsapp_sends`.
   */
  aceptados: number
  fallidos: number
}

/** Dónde se apunta lo que sale, para poder cerrarlo cuando Meta diga algo. */
export interface AnnouncementSendRecord {
  announcementId: string
  firmId: string
}

/** Manda el comunicado a toda la comunidad. Nunca lanza: un fallo de Meta no puede tumbar la publicación. */
export async function sendAnnouncementWhatsApp(
  supabase: SupabaseClient<Database>,
  communityId: string,
  input: AnnouncementParamsInput,
  registro: AnnouncementSendRecord,
): Promise<AnnouncementSendResult> {
  if (!whatsappConfigured()) return { aceptados: 0, fallidos: 0 }

  const numeros = await whatsappRecipients(supabase, communityId)
  if (numeros.length === 0) return { aceptados: 0, fallidos: 0 }

  const params = announcementParams(input)
  const resultados = await Promise.allSettled(
    numeros.map((n) => sendWhatsAppTemplate(n, TEMPLATE_COMUNICADO, params)),
  )

  let aceptados = 0
  let fallidos = 0

  // Una fila por destinatario, con su wamid. Es lo que después casa con el
  // webhook de estado: sin ella, un mensaje que Meta descarte por pacing
  // queda contado como enviado y nadie se entera nunca.
  for (const [i, r] of resultados.entries()) {
    const salida = r.status === 'fulfilled' ? r.value : { ok: false, messageId: null }
    if (salida.ok) aceptados++
    else fallidos++

    await recordTemplateSend(supabase, {
      firmId: registro.firmId,
      communityId,
      kind: 'announcement',
      announcementId: registro.announcementId,
      template: TEMPLATE_COMUNICADO,
      toIdentifier: numeros[i],
      wamid: salida.messageId,
      ok: salida.ok,
    })
  }

  if (fallidos > 0) {
    console.warn(`[comunicado] ${fallidos} de ${numeros.length} no salieron por WhatsApp`)
  }
  return { aceptados, fallidos }
}
