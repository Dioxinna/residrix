import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { createSupabaseServiceClient } from '@/lib/supabase/server'
import {
  verifyMetaSignature,
  parseIncomingMessages,
  parseStatusUpdates,
} from '@/lib/whatsapp/webhook'
import { applyStatusUpdates } from '@/lib/whatsapp/delivery'
import { sendWhatsAppText } from '@/lib/whatsapp/client'
import {
  processIntakeMessage,
  resolveAwaitingChoice,
  resolveCommunityChoice,
  askWhichCommunity,
  flushAwaitingAsAppend,
  appendToIncidence,
  processPendingFor,
  discardAsEmpty,
  BOTON_CANAL,
  type ChannelOption,
  type PendingMessage,
} from '@/lib/intake/process'
import { storeIntakeMedia } from '@/lib/intake/media'
import {
  extractJoinCode,
  findChannelByPhone,
  findLeaseByPhone,
  findDestinationByCode,
  ensureChannel,
} from '@/lib/intake/attribution'
import { esMensajeVacio } from '@/lib/intake/decide'
import { triageIfPossible } from '@/lib/intake/triage'
import { transcribeVoiceNotes } from '@/lib/intake/voice'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Deliberadamente genérico: no confirma ni desmiente que el número esté
// dado de alta en ningún sitio, y no nombra ninguna comunidad.
const PIDE_CODIGO =
  'Hemos recibido tu mensaje. Para poder atenderlo necesitamos saber de qué ' +
  'comunidad escribes: contéstanos solo con el código de seis caracteres que te ' +
  'ha facilitado tu administrador de fincas. Si es urgente, llámale directamente.'

const CODIGO_NO_VALE =
  'Ese código no nos consta. Comprueba con tu administrador de fincas que es el ' +
  'de tu comunidad y vuelve a enviárnoslo.'

// El código era bueno pero el alta no se pudo guardar. Callarse deja al
// vecino esperando una confirmación que no llega, que es justo como se
// escondió el fallo del ON CONFLICT durante semanas.
const ALTA_FALLIDA =
  'Hemos reconocido tu código, pero no hemos podido completar el alta. ' +
  'Inténtalo de nuevo en unos minutos o avisa a tu administrador de fincas.'

/**
 * Alta del webhook en Meta: responde al reto con el mismo token que
 * configuramos en el panel. Se llama una vez, al conectar.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const mode = url.searchParams.get('hub.mode')
  const token = url.searchParams.get('hub.verify_token')
  const challenge = url.searchParams.get('hub.challenge')

  const expected = process.env.WHATSAPP_VERIFY_TOKEN
  if (!expected) {
    return new Response('Verify token not configured', { status: 500 })
  }
  if (mode !== 'subscribe' || token !== expected) {
    return new Response('Forbidden', { status: 403 })
  }
  return new Response(challenge ?? '', { status: 200 })
}

export async function POST(request: Request) {
  const appSecret = process.env.WHATSAPP_APP_SECRET
  if (!appSecret) {
    console.error('[intake/whatsapp] WHATSAPP_APP_SECRET sin configurar')
    return Response.json({ error: 'Not configured' }, { status: 500 })
  }

  // La firma es sobre el cuerpo crudo: parsear y volver a serializar la rompe.
  const rawBody = await request.text()
  if (!verifyMetaSignature(rawBody, request.headers.get('x-hub-signature-256'), appSecret)) {
    return Response.json({ error: 'Bad signature' }, { status: 401 })
  }

  let payload: unknown
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const mensajes = parseIncomingMessages(payload)

  // Los acuses de estado de lo que mandamos nosotros entran por el mismo
  // webhook, en `statuses`. No son mensajes del vecino, pero sí son la
  // única noticia de que Meta ha descartado un envío sin entregarlo.
  const acuses = parseStatusUpdates(payload)
  const supabase = createSupabaseServiceClient()

  if (acuses.length > 0) {
    try {
      await applyStatusUpdates(supabase, acuses)
    } catch (err) {
      // Un acuse que no se pueda aplicar no puede hacer que Meta reintente
      // la entrega entera: lo de dentro ya se habría procesado.
      console.error('[intake/whatsapp] acuses de estado descartados por error:', err)
    }
  }

  if (mensajes.length === 0) {
    return Response.json({ ok: true, handled: 0, statuses: acuses.length })
  }

  for (const msg of mensajes) {
    try {
      const { data: fila, error } = await supabase
        .from('intake_messages')
        .insert({
          source: 'whatsapp',
          external_id: msg.externalId,
          from_identifier: msg.from,
          to_identifier: msg.to,
          body: msg.body,
          raw: msg as unknown as never,
        })
        .select('id')
        .single()

      // Choque con el índice único (source, external_id): Meta reentrega el
      // mismo mensaje y ya lo tratamos. Callar y seguir.
      if (error) {
        if (error.code !== '23505') {
          console.error('[intake/whatsapp] no se pudo guardar:', error.message)
        }
        continue
      }

      // El mismo teléfono puede estar en varias comunidades desde la 022.
      const { data: canales } = await supabase
        .from('contact_channels')
        .select('id, kind, firm_id, community_id, property_id, profile_id, display_name, communities(name)')
        .eq('kind', 'whatsapp')
        .eq('identifier', msg.from)

      const candidatos: ChannelOption[] = (canales ?? []).map((c) => ({
        id: c.id,
        kind: c.kind,
        firm_id: c.firm_id,
        community_id: c.community_id,
        property_id: c.property_id,
        profile_id: c.profile_id,
        display_name: c.display_name,
        community_name: (c.communities as { name: string } | null)?.name ?? 'Su comunidad',
      }))

      // Con un solo destino sabemos a qué despacho apuntar el gasto de IA.
      // Con varios, todavía no: lo dirá él al elegir.
      const firmId = candidatos.length === 1 ? candidatos[0].firm_id : null

      // Fotos y notas de voz se resuelven antes de decidir nada:
      // pertenecen al mensaje, acabe en incidencia o en la bandeja. La
      // transcripción pasa a ser el cuerpo, así que todo lo de después
      // funciona igual que si lo hubiera escrito.
      const [mediaPaths, transcripcion] = await Promise.all([
        storeIntakeMedia(fila.id, msg.mediaIds, supabase),
        transcribeVoiceNotes(msg.audioIds, msg.from, firmId, supabase),
      ])

      const cuerpo = msg.body.trim() || transcripcion || ''

      if (mediaPaths.length > 0 || transcripcion) {
        await supabase
          .from('intake_messages')
          .update({
            ...(mediaPaths.length > 0 ? { media_paths: mediaPaths } : {}),
            ...(transcripcion ? { body: cuerpo } : {}),
          })
          .eq('id', fila.id)
      }

      const entrante: PendingMessage = {
        id: fila.id,
        source: 'whatsapp',
        from_identifier: msg.from,
        body: cuerpo,
        media_paths: mediaPaths,
      }

      // Respuesta a una pregunta nuestra. Va antes que todo lo demás: si lo
      // que eligió fue la comunidad, hasta ahora no sabíamos cuál era.
      if (msg.buttonId) {
        await handleBoton(entrante, msg.buttonId, candidatos, supabase)
        continue
      }

      // Sin texto, sin foto y sin nota de voz no hay nada que tramitar ni
      // nada que preguntarle: ni se le pide el código ni se toca ninguna
      // incidencia. Se mira aquí porque lo que viene detrás —el flush de lo
      // que estaba en espera— también lo daría por bueno.
      if (esMensajeVacio(entrante)) {
        await discardAsEmpty(
          entrante.id,
          candidatos.length === 1 ? candidatos[0].id : null,
          supabase,
        )
        continue
      }

      if (candidatos.length === 0) {
        await handleDesconocido(entrante, supabase)
        continue
      }

      // Varias comunidades posibles y el mensaje no dice cuál. Que lo diga
      // él; si no se le puede preguntar, se queda en la bandeja.
      if (candidatos.length > 1) {
        const preguntado = await askWhichCommunity(entrante, candidatos, supabase)
        if (!preguntado) {
          console.warn('[intake/whatsapp] no se pudo preguntar por la comunidad')
        }
        continue
      }

      const canal = candidatos[0]

      // Escribió en vez de pulsar: lo que estaba en espera se añade a la
      // incidencia por la que le preguntamos, y este mensaje con ello.
      const destino = await flushAwaitingAsAppend(msg.from, canal, supabase)
      const resultado = destino
        ? await appendToIncidence(entrante, canal, destino, supabase, true)
        : await processIntakeMessage(entrante, canal, supabase)

      if (resultado.kind === 'failed') {
        console.error('[intake/whatsapp] conversión falló:', resultado.error)
        await supabase
          .from('intake_messages')
          .update({ error: resultado.error })
          .eq('id', fila.id)
      }
    } catch (err) {
      // Un mensaje roto no debe tumbar la entrega entera: Meta reintentaría
      // el lote completo y duplicaría trabajo sobre los que sí salieron.
      console.error('[intake/whatsapp] mensaje descartado por error:', err)
    }
  }

  return Response.json({ ok: true, handled: mensajes.length, statuses: acuses.length })
}

/**
 * El vecino ha pulsado un botón o elegido en una lista. Dos preguntas
 * posibles: de qué comunidad escribe, o de qué incidencia habla.
 *
 * El botón en sí no es una incidencia, así que su fila se marca y se
 * descarta: lo que se procesa es lo que estaba esperando.
 */
async function handleBoton(
  mensaje: PendingMessage,
  buttonId: string,
  candidatos: ChannelOption[],
  supabase: SupabaseClient<Database>,
): Promise<void> {
  const resuelto = buttonId.startsWith(BOTON_CANAL)
    ? await resolveCommunityChoice(buttonId, mensaje.from_identifier, supabase)
    : candidatos.length === 1
      ? await resolveAwaitingChoice(buttonId, mensaje.from_identifier, candidatos[0], supabase)
      : null

  if (!resuelto) {
    console.warn('[intake/whatsapp] botón sin nada esperando:', buttonId)
  }

  await supabase
    .from('intake_messages')
    .update({
      status: 'discarded',
      is_incidence: false,
      triage_reason: 'Respuesta a una pregunta nuestra.',
      ...(candidatos.length === 1 ? { contact_channel_id: candidatos[0].id } : {}),
    })
    .eq('id', mensaje.id)
}

/**
 * Un teléfono que no está vinculado a ninguna comunidad. Con un único
 * número para todos los despachos, el mensaje no trae nada que diga de
 * quién es, así que se intenta averiguar en dos pasos antes de rendirse:
 *
 *   1. El código de comunidad, si es lo que acaba de mandar.
 *   2. Su teléfono en una cuenta del producto, que resuelve a quien ya usa
 *      la app sin que tenga que hacer nada.
 *
 * Si ninguno cuadra, se le pide el código. El mensaje se queda pendiente,
 * pero ya no lo ve ningún despacho hasta que haya atribución.
 */
async function handleDesconocido(
  mensaje: PendingMessage,
  supabase: SupabaseClient<Database>,
): Promise<void> {
  const cuerpo = (mensaje.body ?? '').trim()

  // ---- 1. ¿Es un código? ----
  const codigo = extractJoinCode(cuerpo)
  if (codigo) {
    const destinoCodigo = await findDestinationByCode(codigo, supabase)

    // El propio código no es una incidencia, venga bien o mal.
    await supabase
      .from('intake_messages')
      .update({
        status: 'discarded',
        is_incidence: false,
        triage_reason: destinoCodigo ? 'Código de alta.' : 'Código de alta que no existe.',
      })
      .eq('id', mensaje.id)

    if (!destinoCodigo) {
      await sendWhatsAppText(mensaje.from_identifier, CODIGO_NO_VALE)
      return
    }

    const canal = await ensureChannel(
      mensaje.from_identifier,
      {
        communityId: destinoCodigo.communityId,
        firmId: destinoCodigo.firmId,
        propertyId: destinoCodigo.propertyId,
      },
      supabase,
    )
    if (!canal) {
      await sendWhatsAppText(mensaje.from_identifier, ALTA_FALLIDA)
      return
    }

    await sendWhatsAppText(
      mensaje.from_identifier,
      `Listo, te hemos asociado a ${destinoCodigo.name}. Cuéntanos qué ocurre y lo ` +
        'registramos como aviso.',
    )

    // Lo que hubiera escrito antes de dar el código se procesa ahora.
    await processPendingFor(mensaje.from_identifier, 'whatsapp', canal, supabase)
    return
  }

  // ---- 2. ¿Reconocemos su teléfono? ----
  // Primero entre quienes tienen cuenta, y si no, entre los inquilinos con
  // contrato vigente: ahí el número lo tecleó el despacho al firmar.
  const porTelefono = await findChannelByPhone(mensaje.from_identifier, supabase)
  const porContrato = porTelefono
    ? null
    : await findLeaseByPhone(mensaje.from_identifier, supabase)

  const destino = porTelefono
    ? {
        communityId: porTelefono.communityId,
        firmId: porTelefono.firmId,
        profileId: porTelefono.profileId,
      }
    : porContrato
      ? {
          communityId: porContrato.communityId,
          firmId: porContrato.firmId,
          propertyId: porContrato.propertyId,
        }
      : null

  if (destino) {
    const canal = await ensureChannel(mensaje.from_identifier, destino, supabase)
    if (canal) {
      await processIntakeMessage(mensaje, canal, supabase)
      return
    }
  }

  // ---- 3. A pedirle el código ----
  const triage = await triageIfPossible(
    { identifier: mensaje.from_identifier, text: cuerpo, abiertas: [], firmId: null },
    supabase,
  )

  if (triage) {
    await supabase
      .from('intake_messages')
      .update({ is_incidence: triage.is_incidence, triage_reason: triage.reason ?? null })
      .eq('id', mensaje.id)
  }

  // Contestar a un «gracias» pidiéndole un código es ruido.
  if (triage?.is_incidence === false) return

  await sendWhatsAppText(mensaje.from_identifier, PIDE_CODIGO)
}
