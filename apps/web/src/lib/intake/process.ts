import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { createSupabaseServiceClient } from '@/lib/supabase/server'
import { sendWhatsAppButtons, sendWhatsAppList, sendWhatsAppText } from '@/lib/whatsapp/client'
import { sendEmailReply } from '@/lib/email/client'
import { provisionalTitle } from './thread'
import { decideIntake, esMensajeVacio, type OpenIncidenceRef } from './decide'
import { triageIfPossible } from './triage'

type Service = SupabaseClient<Database>

const CLASSIFY_PATH = '/api/ai/classify-incidence'
const OPEN_STATUSES = ['open', 'in_progress', 'pending_neighbor']

/** Ids de los botones. Viajan a Meta y vuelven tal cual. */
export const BOTON_NUEVA = 'intake_nueva'
export const BOTON_MISMA = 'intake_misma'
/** El id de la comunidad elegida viaja detrás del prefijo. */
export const BOTON_CANAL = 'intake_canal:'

/**
 * Un mensaje sin texto ya solo puede ser una foto: los vacíos de verdad se
 * descartan antes de llegar aquí.
 */
const SOLO_FOTO = 'Ha enviado una foto, sin texto.'

/** Lo que ve el administrador en la bandeja junto a un mensaje vacío. */
export const RAZON_VACIO = 'Mensaje sin texto ni adjuntos.'

/**
 * Lo deja fuera del circuito: no es una incidencia y no hay nada que el
 * administrador pueda hacer con él, así que se descarta en vez de quedarse
 * pendiente. La fila sigue ahí con su `raw` para poder mirarla.
 */
export async function discardAsEmpty(
  mensajeId: string,
  canalId: string | null,
  supabase: Service,
): Promise<void> {
  await supabase
    .from('intake_messages')
    .update({
      status: 'discarded',
      is_incidence: false,
      triage_reason: RAZON_VACIO,
      ...(canalId ? { contact_channel_id: canalId } : {}),
    })
    .eq('id', mensajeId)
}

export interface PendingMessage {
  id: string
  source: string
  from_identifier: string
  body: string | null
  media_paths?: string[] | null
}

/** Un destino posible para un teléfono que está en varias comunidades. */
export interface ChannelOption extends Channel {
  community_name: string
}

export interface Channel {
  id: string
  /** Por dónde le contestamos: no todo lo que entra es WhatsApp. */
  kind: string
  firm_id: string
  /** Null cuando el canal es el de un inquilino de un piso sin comunidad. */
  community_id: string | null
  /** Puesto cuando el remitente es el inquilino de una vivienda concreta. */
  property_id: string | null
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
  // Nada que tramitar: ni se abre incidencia ni se engorda el hilo de una
  // abierta. Se marca y se descarta, porque tampoco hay nada que revisar.
  if (esMensajeVacio(mensaje)) {
    await discardAsEmpty(mensaje.id, canal.id, supabase)
    return { kind: 'not_incidence', reason: RAZON_VACIO }
  }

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
    // Sin cuenta no hay `sender_id`, y sin esto el hilo enseñaba «Usuario
    // eliminado» en todo lo que entra de fuera. Con dos vecinos en el mismo
    // aviso, saber quién escribió cada cosa deja de ser un detalle.
    external_contact_id: canal.profile_id ? null : canal.id,
    content: cuerpo || SOLO_FOTO,
    is_internal: false,
  })
  if (error) return { kind: 'failed', error: error.message }

  // Puede ser la primera vez que este vecino escribe en este aviso: si se
  // unió al de otro, es aquí donde pasa a contar como avisador.
  await registerReporter(supabase, incidenceId, canal.id)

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
      awaiting_kind: null,
    })
    .eq('id', mensaje.id)

  const reference = await referenceOf(supabase, incidenceId)
  if (avisar) {
    await replyToSender(
      canal,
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
  // Si el canal es el de un inquilino, la incidencia nace como de
  // alquiler. Sigue colgando de la comunidad y con las mismas policies:
  // `scope` solo dice a quién se le factura la reparación.
  const alquiler = canal.property_id
    ? await activeLeaseFor(supabase, canal.property_id)
    : null

  const { data: incidencia, error } = await supabase
    .from('incidences')
    .insert({
      community_id: canal.community_id,
      // Un piso suelto no tiene comunidad, así que la incidencia se
      // sostiene sola con el despacho. El trigger de la 025 lo rellenaría
      // igual, pero decirlo aquí evita depender de él.
      firm_id: canal.firm_id,
      scope: canal.property_id ? 'rental' : 'community',
      property_id: canal.property_id,
      lease_id: alquiler,
      // Puede ser null: el remitente no tiene por qué tener cuenta. Quien
      // responde a quién lo resuelve external_contact_id.
      reported_by: canal.profile_id,
      external_contact_id: canal.id,
      source: mensaje.source,
      title: provisionalTitle(cuerpo),
      description: cuerpo || SOLO_FOTO,
      category: 'other',
      external_photo_paths: mensaje.media_paths ?? [],
    })
    .select('id, reference')
    .single()

  if (error || !incidencia) {
    return { kind: 'failed', error: error?.message ?? 'insert devolvió vacío' }
  }

  await registerReporter(supabase, incidencia.id, canal.id)

  await supabase
    .from('intake_messages')
    .update({
      status: 'converted',
      incidence_id: incidencia.id,
      contact_channel_id: canal.id,
      awaiting_for: null,
      awaiting_kind: null,
    })
    .eq('id', mensaje.id)

  if (avisar) {
    await replyToSender(
      canal,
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
 * Hay una incidencia abierta con la que este mensaje podría tener que ver
 * y no lo tenemos claro: o es suya y la IA cree que esto es otra cosa, o es
 * de otro vecino y la IA cree que es la misma. Lo sabe él mejor que
 * nosotros: dos botones y a esperar.
 *
 * Si no se le puede preguntar —por correo no hay botones— se abre una
 * nueva. Nunca se le cuelga nada a la incidencia de otro a ciegas.
 */
async function askWhich(
  mensaje: PendingMessage,
  canal: Channel,
  decision: { incidenceId: string; reference: number; title: string; ajena: boolean },
  supabase: Service,
  avisar: boolean,
): Promise<ProcessResult> {
  // Los botones son de WhatsApp. Por correo no hay forma de preguntar sin
  // montar un ida y vuelta de texto libre, así que se crea lo que estimó
  // la IA y el administrador lo mueve si acertó mal.
  if (!avisar || canal.kind !== 'whatsapp') {
    return createIncidence(mensaje, canal, (mensaje.body ?? '').trim(), supabase, false)
  }

  // Dos preguntas distintas con la misma respuesta. La de la incidencia
  // ajena no dice quién la abrió —no es asunto suyo— solo de qué va.
  const pregunta = decision.ajena
    ? `Ya hay un aviso abierto en tu comunidad por esto: #${decision.reference} ` +
      `(«${decision.title}»). ¿Nos hablas de eso mismo?`
    : `Tienes el aviso #${decision.reference} abierto («${decision.title}»). ` +
      '¿Esto es sobre ese mismo aviso o es algo distinto?'

  const enviado = await sendWhatsAppButtons(
    mensaje.from_identifier,
    pregunta,
    [
      { id: BOTON_MISMA, title: decision.ajena ? 'Sí, es eso' : `Es el #${decision.reference}` },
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
      awaiting_kind: 'thread',
      awaiting_for: decision.incidenceId,
      contact_channel_id: canal.id,
    })
    .eq('id', mensaje.id)

  return { kind: 'asked', incidenceId: decision.incidenceId, reference: decision.reference }
}

/**
 * El mismo teléfono está vinculado a más de una comunidad —un propietario
 * con pisos en dos edificios, o un inquilino que además es propietario— y
 * el mensaje entrante no dice a cuál se refiere. Lo sabe él.
 */
export async function askWhichCommunity(
  mensaje: PendingMessage,
  candidatos: ChannelOption[],
  supabase: Service = createSupabaseServiceClient(),
): Promise<boolean> {
  const pregunta =
    'Tenemos tu número en más de una comunidad. ¿Desde cuál escribes?'

  // Hasta tres caben en botones, que es un toque; de ahí en adelante, lista.
  const enviado =
    candidatos.length <= 3
      ? await sendWhatsAppButtons(
          mensaje.from_identifier,
          pregunta,
          candidatos.map((c) => ({ id: `${BOTON_CANAL}${c.id}`, title: c.community_name })),
        )
      : await sendWhatsAppList(
          mensaje.from_identifier,
          pregunta,
          'Elegir comunidad',
          candidatos.slice(0, 10).map((c) => ({
            id: `${BOTON_CANAL}${c.id}`,
            title: c.community_name,
          })),
        )

  if (!enviado) return false

  await supabase
    .from('intake_messages')
    .update({ status: 'awaiting_choice', awaiting_kind: 'community' })
    .eq('id', mensaje.id)

  return true
}

/**
 * Ha elegido comunidad. Todo lo que tuviera esperando por ese motivo se
 * procesa ya con el canal elegido, en orden de llegada.
 */
export async function resolveCommunityChoice(
  buttonId: string,
  identifier: string,
  supabase: Service = createSupabaseServiceClient(),
): Promise<ProcessResult | null> {
  const canalId = buttonId.slice(BOTON_CANAL.length)

  const { data: canal } = await supabase
    .from('contact_channels')
    .select('id, kind, firm_id, community_id, property_id, profile_id, display_name, identifier')
    .eq('id', canalId)
    .maybeSingle()

  // El id del botón lo pusimos nosotros, pero llega de fuera: que el canal
  // sea de verdad de quien escribe no se da por supuesto.
  if (!canal || canal.identifier !== identifier) {
    console.warn('[intake] elección de comunidad que no cuadra con el remitente')
    return null
  }

  const { data: esperando } = await supabase
    .from('intake_messages')
    .select('id, source, from_identifier, body, media_paths')
    .eq('from_identifier', identifier)
    .eq('status', 'awaiting_choice')
    .eq('awaiting_kind', 'community')
    .order('received_at', { ascending: true })

  const lista = esperando ?? []
  let ultimo: ProcessResult | null = null

  for (const [indice, m] of lista.entries()) {
    // El estado vuelve a «pending» para que processIntakeMessage decida de
    // cero: ya sabemos la comunidad, falta saber si abre o continúa.
    await supabase
      .from('intake_messages')
      .update({ status: 'pending', awaiting_kind: null })
      .eq('id', m.id)

    ultimo = await processIntakeMessage(
      m as PendingMessage,
      canal as Channel,
      supabase,
      indice === lista.length - 1,
    )
  }

  return ultimo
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
 * Escribió en vez de pulsar. Lo que tenía en espera se resuelve solo:
 * nunca se pierde nada, y como mucho queda en el hilo equivocado, que el
 * administrador ve y puede mover.
 *
 * Con un matiz que la 031 obliga a hacer: si le preguntamos por el aviso de
 * otro vecino, no contestar no vale como sí. Ese caso abre el suyo.
 * Devuelve la incidencia a la que fue a parar, si hubo alguna.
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

    const mensaje: PendingMessage = {
      id: m.id,
      source: m.source,
      from_identifier: m.from_identifier,
      body: m.body,
      media_paths: m.media_paths,
    }

    // Si por lo que le preguntamos era el aviso de otro vecino, callarse no
    // es un sí. Ahí se le abre el suyo, que es el error barato: dos avisos
    // que el administrador puede juntar, y no el mensaje de un vecino
    // colgado del expediente de otro sin que nadie lo haya dicho.
    const suya = await isReporterOf(supabase, m.awaiting_for, canal.id)
    if (!suya) {
      const nueva = await createIncidence(mensaje, canal, (m.body ?? '').trim(), supabase, false)
      if (nueva.kind === 'converted') destino = nueva.incidenceId
      continue
    }

    destino = m.awaiting_for
    await appendToIncidence(mensaje, canal, m.awaiting_for, supabase, false)
  }
  return destino
}

/** Si este canal ya figura como avisador de esa incidencia. */
async function isReporterOf(
  supabase: Service,
  incidenceId: string,
  canalId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from('incidence_reporters')
    .select('incidence_id')
    .eq('incidence_id', incidenceId)
    .eq('contact_channel_id', canalId)
    .maybeSingle()

  if (data) return true

  // Respaldo para las incidencias anteriores a la 031, por si el backfill
  // no las hubiera cubierto.
  const { data: inc } = await supabase
    .from('incidences')
    .select('external_contact_id')
    .eq('id', incidenceId)
    .maybeSingle()

  return inc?.external_contact_id === canalId
}

async function awaitingFor(supabase: Service, identifier: string) {
  const { data } = await supabase
    .from('intake_messages')
    .select('id, source, from_identifier, body, media_paths, awaiting_for')
    .eq('from_identifier', identifier)
    .eq('status', 'awaiting_choice')
    .eq('awaiting_kind', 'thread')
    .order('received_at', { ascending: true })

  return data ?? []
}

/**
 * Lo que hay abierto y con lo que este mensaje podría tener que ver.
 *
 * No son solo las suyas: el portal, el ascensor y el pasillo son de todos,
 * y dos vecinos avisando de la misma luz fundida son un problema, no dos.
 * De las ajenas solo entran las de zonas comunes —una avería dentro de otra
 * vivienda no es asunto suyo y no se le va a enseñar— y nunca se le añade
 * nada a una sin que él lo confirme.
 */
async function openIncidencesFor(
  supabase: Service,
  canal: Channel,
): Promise<OpenIncidenceRef[]> {
  const base = supabase
    .from('incidences')
    .select('id, reference, title, created_at, scope, external_contact_id, incidence_reporters(contact_channel_id)')
    .in('status', OPEN_STATUSES)
    .order('created_at', { ascending: false })
    .limit(20)

  // Un piso suelto sin comunidad no comparte zonas con nadie: ahí lo único
  // comparable es lo que haya avisado él mismo.
  const { data } = canal.community_id
    ? await base.eq('community_id', canal.community_id)
    : await base.eq('external_contact_id', canal.id)

  const filas = data ?? []

  const abiertas: OpenIncidenceRef[] = []
  for (const inc of filas) {
    const avisadores = (inc.incidence_reporters ?? []) as { contact_channel_id: string }[]
    const propia =
      inc.external_contact_id === canal.id ||
      avisadores.some((r) => r.contact_channel_id === canal.id)

    // Una avería dentro de otra vivienda no es asunto suyo y no se le va a
    // nombrar en una pregunta.
    if (!propia && inc.scope !== 'community') continue

    abiertas.push({
      id: inc.id,
      reference: inc.reference,
      title: inc.title,
      created_at: inc.created_at,
      propia,
    })
  }

  return abiertas
}

/**
 * Deja constancia de que este canal ha avisado de esta incidencia. Es lo
 * que hace que las novedades le lleguen también a él y no solo al primero
 * que escribió.
 */
async function registerReporter(
  supabase: Service,
  incidenceId: string,
  canalId: string,
): Promise<void> {
  const { error } = await supabase
    .from('incidence_reporters')
    .upsert(
      { incidence_id: incidenceId, contact_channel_id: canalId },
      { onConflict: 'incidence_id,contact_channel_id', ignoreDuplicates: true },
    )
  if (error) console.warn('[intake] no se pudo apuntar al avisador:', error.message)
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

/** El contrato vigente de esa vivienda, si lo hay. */
async function activeLeaseFor(supabase: Service, propertyId: string): Promise<string | null> {
  const { data } = await supabase
    .from('leases')
    .select('id')
    .eq('property_id', propertyId)
    .eq('status', 'active')
    .maybeSingle()
  return data?.id ?? null
}

/**
 * La confirmación sale por donde llegó el aviso. Antes esto era una
 * llamada directa a WhatsApp, que con el correo entrante habría intentado
 * mandar un mensaje a una dirección de email.
 */
async function replyToSender(canal: Channel, destinatario: string, texto: string): Promise<void> {
  if (canal.kind === 'email') {
    await sendEmailReply(destinatario, 'Tu aviso a la administración', texto)
    return
  }
  await sendWhatsAppText(destinatario, texto)
}
