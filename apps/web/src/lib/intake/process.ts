import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { createSupabaseServiceClient } from '@/lib/supabase/server'
import { sendWhatsAppButtons, sendWhatsAppText } from '@/lib/whatsapp/client'
import { provisionalTitle } from './thread'
import { decideIntake, type OpenIncidenceRef } from './decide'
import { triageIfPossible } from './triage'

type Service = SupabaseClient<Database>

const CLASSIFY_PATH = '/api/ai/classify-incidence'
const OPEN_STATUSES = ['open', 'in_progress', 'pending_neighbor']

/** Ids de los dos botones. Viajan a Meta y vuelven tal cual. */
export const BOTON_NUEVA = 'intake_nueva'
export const BOTON_MISMA = 'intake_misma'

export interface PendingMessage {
  id: string
  source: string
  from_identifier: string
  body: string | null
  media_paths?: string[] | null
}

export interface Channel {
  id: string
  firm_id: string
  community_id: string
  profile_id: string | null
  display_name: string | null
}

export type ProcessResult =
  | { kind: 'converted'; incidenceId: string; reference: number }
  | { kind: 'appended'; incidenceId: string; reference: number }
  | { kind: 'asked'; incidenceId: string; reference: number }
  | { kind: 'not_incidence'; reason: string }
  | { kind: 'failed'; error: string }

/**
 * Convierte un mensaje ya vinculado en incidencia nueva, lo añade al hilo
 * de una abierta, o le pregunta al vecino cuál de las dos cosas es. Corre
 * con rol de servicio: las policies de incidences exigen
 * `reported_by = auth.uid()` y aquí no hay sesión de nadie.
 *
 * La autorización no la da RLS, la da el vínculo: `contact_channels` dice a
 * qué comunidad pertenece ese remitente, y lo creó un administrador de esa
 * firma a mano.
 *
 * `avisar` existe porque al vincular un remitente desde la bandeja se
 * procesan de golpe todos sus pendientes: mandarle un WhatsApp por cada uno
 * sería una ráfaga de mensajes por algo que hizo el administrador, no él.
 */
export async function processIntakeMessage(
  mensaje: PendingMessage,
  canal: Channel,
  supabase: Service = createSupabaseServiceClient(),
  avisar = true,
): Promise<ProcessResult> {
  const cuerpo = (mensaje.body ?? '').trim()
  const abiertas = await openIncidencesFor(supabase, canal)

  const triage = await triageIfPossible(
    {
      identifier: mensaje.from_identifier,
      text: cuerpo,
      abiertas: abiertas.map((a) => ({ reference: a.reference, title: a.title })),
      firmId: canal.firm_id,
    },
    supabase,
  )

  if (triage) {
    await supabase
      .from('intake_messages')
      .update({ is_incidence: triage.is_incidence, triage_reason: triage.reason ?? null })
      .eq('id', mensaje.id)
  }

  const decision = decideIntake(triage, abiertas)

  switch (decision.kind) {
    case 'not_incidence':
      // Se queda «pending» y marcado: la bandeja lo enseña aparte y el
      // administrador tiene la última palabra. Nunca se descarta solo.
      await supabase
        .from('intake_messages')
        .update({ contact_channel_id: canal.id })
        .eq('id', mensaje.id)
      return { kind: 'not_incidence', reason: decision.reason }

    case 'append':
      return appendToIncidence(mensaje, canal, decision.incidenceId, supabase, avisar)

    case 'ask':
      return askWhich(mensaje, canal, decision, supabase, avisar)

    case 'create':
      return createIncidence(mensaje, canal, cuerpo, supabase, avisar)
  }
}

export async function appendToIncidence(
  mensaje: PendingMessage,
  canal: Channel,
  incidenceId: string,
  supabase: Service,
  avisar: boolean,
): Promise<ProcessResult> {
  const cuerpo = (mensaje.body ?? '').trim()

  const { error } = await supabase.from('incidence_messages').insert({
    incidence_id: incidenceId,
    sender_id: canal.profile_id,
    content: cuerpo || '(mensaje sin texto)',
    is_internal: false,
  })
  if (error) return { kind: 'failed', error: error.message }

  // Las fotos que trae este mensaje se suman a las de la incidencia.
  const rutas = mensaje.media_paths ?? []
  if (rutas.length > 0) await addExternalPhotos(supabase, incidenceId, rutas)

  await supabase
    .from('intake_messages')
    .update({
      status: 'appended',
      incidence_id: incidenceId,
      contact_channel_id: canal.id,
      awaiting_for: null,
    })
    .eq('id', mensaje.id)

  const reference = await referenceOf(supabase, incidenceId)
  if (avisar) {
    await sendWhatsAppText(
      mensaje.from_identifier,
      `Añadido a tu aviso #${reference}. Gracias por el detalle.`,
    )
  }

  return { kind: 'appended', incidenceId, reference }
}

async function createIncidence(
  mensaje: PendingMessage,
  canal: Channel,
  cuerpo: string,
  supabase: Service,
  avisar: boolean,
): Promise<ProcessResult> {
  const { data: incidencia, error } = await supabase
    .from('incidences')
    .insert({
      community_id: canal.community_id,
      // Puede ser null: el remitente no tiene por qué tener cuenta. Quien
      // responde a quién lo resuelve external_contact_id.
      reported_by: canal.profile_id,
      external_contact_id: canal.id,
      source: mensaje.source,
      title: provisionalTitle(cuerpo),
      description: cuerpo || 'Mensaje recibido sin texto.',
      category: 'other',
      external_photo_paths: mensaje.media_paths ?? [],
    })
    .select('id, reference')
    .single()

  if (error || !incidencia) {
    return { kind: 'failed', error: error?.message ?? 'insert devolvió vacío' }
  }

  await supabase
    .from('intake_messages')
    .update({
      status: 'converted',
      incidence_id: incidencia.id,
      contact_channel_id: canal.id,
      awaiting_for: null,
    })
    .eq('id', mensaje.id)

  if (avisar) {
    await sendWhatsAppText(
      mensaje.from_identifier,
      `Hemos registrado tu aviso con el número #${incidencia.reference}. ` +
        'Te escribimos por aquí en cuanto haya novedades.',
    )
  }

  // La IA afina título, categoría y urgencia después. Si falla, la
  // incidencia ya existe: se queda en «Otros» y media, que es recuperable.
  await requestClassification(incidencia.id, cuerpo)

  return { kind: 'converted', incidenceId: incidencia.id, reference: incidencia.reference }
}

/**
 * La IA cree que es otro asunto, pero hay una incidencia abierta de este
 * mismo vecino. Lo sabe él mejor que nosotros: dos botones y a esperar.
 */
async function askWhich(
  mensaje: PendingMessage,
  canal: Channel,
  decision: { incidenceId: string; reference: number; title: string },
  supabase: Service,
  avisar: boolean,
): Promise<ProcessResult> {
  // Si no se le puede preguntar, no tiene sentido dejarlo esperando una
  // respuesta que nunca va a llegar: se crea, que es lo que estimó la IA.
  if (!avisar) {
    return createIncidence(mensaje, canal, (mensaje.body ?? '').trim(), supabase, false)
  }

  const enviado = await sendWhatsAppButtons(
    mensaje.from_identifier,
    `Tienes el aviso #${decision.reference} abierto («${decision.title}»). ` +
      '¿Esto es sobre ese mismo aviso o es algo distinto?',
    [
      { id: BOTON_MISMA, title: `Es el #${decision.reference}` },
      { id: BOTON_NUEVA, title: 'Es algo nuevo' },
    ],
  )

  if (!enviado) {
    // Sin pregunta no hay respuesta posible. Antes que perder el mensaje,
    // se crea la incidencia que la IA había estimado.
    return createIncidence(mensaje, canal, (mensaje.body ?? '').trim(), supabase, false)
  }

  await supabase
    .from('intake_messages')
    .update({
      status: 'awaiting_choice',
      awaiting_for: decision.incidenceId,
      contact_channel_id: canal.id,
    })
    .eq('id', mensaje.id)

  return { kind: 'asked', incidenceId: decision.incidenceId, reference: decision.reference }
}

/**
 * El vecino ha pulsado uno de los dos botones. Resuelve todo lo que tenga
 * en espera, no solo el último: puede haber escrito dos veces antes de
 * contestar.
 */
export async function resolveAwaitingChoice(
  buttonId: string,
  identifier: string,
  canal: Channel,
  supabase: Service = createSupabaseServiceClient(),
): Promise<ProcessResult | null> {
  const esperando = await awaitingFor(supabase, identifier)
  if (esperando.length === 0) return null

  let ultimo: ProcessResult | null = null

  for (const [indice, m] of esperando.entries()) {
    // Solo el último avisa: la confirmación es una, aunque hubiera varios
    // mensajes en espera.
    const avisar = indice === esperando.length - 1
    const mensaje: PendingMessage = {
      id: m.id,
      source: m.source,
      from_identifier: m.from_identifier,
      body: m.body,
      media_paths: m.media_paths,
    }

    ultimo =
      buttonId === BOTON_MISMA && m.awaiting_for
        ? await appendToIncidence(mensaje, canal, m.awaiting_for, supabase, avisar)
        : await createIncidence(mensaje, canal, (m.body ?? '').trim(), supabase, avisar)
  }

  return ultimo
}

/**
 * Escribió en vez de pulsar. Lo que tenía en espera se añade a la
 * incidencia abierta por la que le preguntamos: nunca se pierde nada, y
 * como mucho queda en el hilo equivocado, que el administrador ve y puede
 * mover. Devuelve la incidencia a la que fue a parar, si hubo alguna.
 */
export async function flushAwaitingAsAppend(
  identifier: string,
  canal: Channel,
  supabase: Service,
): Promise<string | null> {
  const esperando = await awaitingFor(supabase, identifier)
  if (esperando.length === 0) return null

  let destino: string | null = null
  for (const m of esperando) {
    if (!m.awaiting_for) continue
    destino = m.awaiting_for
    await appendToIncidence(
      {
        id: m.id,
        source: m.source,
        from_identifier: m.from_identifier,
        body: m.body,
        media_paths: m.media_paths,
      },
      canal,
      m.awaiting_for,
      supabase,
      false,
    )
  }
  return destino
}

async function awaitingFor(supabase: Service, identifier: string) {
  const { data } = await supabase
    .from('intake_messages')
    .select('id, source, from_identifier, body, media_paths, awaiting_for')
    .eq('from_identifier', identifier)
    .eq('status', 'awaiting_choice')
    .order('received_at', { ascending: true })

  return data ?? []
}

async function openIncidencesFor(
  supabase: Service,
  canal: Channel,
): Promise<OpenIncidenceRef[]> {
  const { data } = await supabase
    .from('incidences')
    .select('id, reference, title, created_at')
    .eq('external_contact_id', canal.id)
    .in('status', OPEN_STATUSES)
    .order('created_at', { ascending: false })
    .limit(10)

  return (data ?? []) as OpenIncidenceRef[]
}

async function referenceOf(supabase: Service, incidenceId: string): Promise<number> {
  const { data } = await supabase
    .from('incidences')
    .select('reference')
    .eq('id', incidenceId)
    .single()
  return data?.reference ?? 0
}

/** Las fotos nuevas se suman a las que ya tuviera, sin repetir. */
async function addExternalPhotos(
  supabase: Service,
  incidenceId: string,
  rutas: string[],
): Promise<void> {
  const { data } = await supabase
    .from('incidences')
    .select('external_photo_paths')
    .eq('id', incidenceId)
    .single()

  const actuales = data?.external_photo_paths ?? []
  const todas = [...new Set([...actuales, ...rutas])]
  await supabase
    .from('incidences')
    .update({ external_photo_paths: todas })
    .eq('id', incidenceId)
}

/**
 * La clasificación va contra nuestra propia ruta en vez de llamar al
 * proveedor aquí, para no duplicar la puerta de plan ni el toggle por firma
 * que esa ruta ya aplica.
 */
async function requestClassification(incidenceId: string, description: string): Promise<void> {
  if (!description) return

  const base = process.env.NEXT_PUBLIC_APP_URL
  const secret = process.env.INTERNAL_API_SECRET
  if (!base || !secret) {
    console.warn('[intake] sin NEXT_PUBLIC_APP_URL o INTERNAL_API_SECRET: no se clasifica')
    return
  }

  try {
    const res = await fetch(`${base}${CLASSIFY_PATH}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ incidenceId, description }),
    })
    if (!res.ok) console.warn('[intake] clasificación respondió', res.status)
  } catch (err) {
    console.warn('[intake] clasificación falló:', err)
  }
}

/**
 * Al vincular un remitente desde la bandeja se procesan TODOS sus mensajes
 * pendientes, en orden de llegada, no solo el que el administrador tenía
 * delante. Solo el último avisa al vecino, para no mandarle una ráfaga.
 */
export async function processPendingFor(
  identifier: string,
  source: string,
  canal: Channel,
  supabase: Service = createSupabaseServiceClient(),
): Promise<{ procesados: number; fallidos: number; descartados: number }> {
  const { data: pendientes } = await supabase
    .from('intake_messages')
    .select('id, source, from_identifier, body, media_paths')
    .eq('from_identifier', identifier)
    .eq('source', source)
    .eq('status', 'pending')
    .order('received_at', { ascending: true })

  const lista = pendientes ?? []
  let procesados = 0
  let fallidos = 0
  let descartados = 0

  for (const [indice, mensaje] of lista.entries()) {
    const resultado = await processIntakeMessage(
      mensaje as PendingMessage,
      canal,
      supabase,
      indice === lista.length - 1,
    )

    if (resultado.kind === 'failed') {
      fallidos++
      await supabase
        .from('intake_messages')
        .update({ error: resultado.error })
        .eq('id', mensaje.id)
    } else if (resultado.kind === 'not_incidence') {
      descartados++
    } else {
      procesados++
    }
  }

  return { procesados, fallidos, descartados }
}
