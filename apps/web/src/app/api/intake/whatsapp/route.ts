import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { createSupabaseServiceClient } from '@/lib/supabase/server'
import { verifyMetaSignature, parseIncomingMessages } from '@/lib/whatsapp/webhook'
import { sendWhatsAppText } from '@/lib/whatsapp/client'
import {
  processIntakeMessage,
  resolveAwaitingChoice,
  flushAwaitingAsAppend,
  appendToIncidence,
  type Channel,
  type PendingMessage,
} from '@/lib/intake/process'
import { storeIntakeMedia } from '@/lib/intake/media'
import { triageIfPossible } from '@/lib/intake/triage'
import { transcribeVoiceNotes } from '@/lib/intake/voice'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ACUSE_DESCONOCIDO =
  'Hemos recibido tu mensaje. Todavía no tenemos este número asociado a ninguna ' +
  'comunidad, así que lo revisará una persona. Si es urgente, llama a tu administrador de fincas.'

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
  if (mensajes.length === 0) {
    // Acuses de entrega y de lectura entran por aquí. No son nada para nosotros.
    return Response.json({ ok: true, handled: 0 })
  }

  const supabase = createSupabaseServiceClient()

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

      // Fotos y notas de voz se resuelven antes de decidir nada:
      // pertenecen al mensaje, acabe en incidencia o en la bandeja. La
      // transcripción pasa a ser el cuerpo, así que todo lo de después
      // funciona igual que si lo hubiera escrito.
      const [mediaPaths, transcripcion] = await Promise.all([
        storeIntakeMedia(fila.id, msg.mediaIds, supabase),
        transcribeVoiceNotes(msg.audioIds, msg.from),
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

      const { data: canal } = await supabase
        .from('contact_channels')
        .select('id, firm_id, community_id, profile_id, display_name')
        .eq('kind', 'whatsapp')
        .eq('identifier', msg.from)
        .maybeSingle()

      const entrante: PendingMessage = {
        id: fila.id,
        source: 'whatsapp',
        from_identifier: msg.from,
        body: cuerpo,
        media_paths: mediaPaths,
      }

      if (!canal) {
        await handleDesconocido(entrante, supabase)
        continue
      }

      // Pulsó uno de los dos botones de una pregunta anterior.
      if (msg.buttonId) {
        const resuelto = await resolveAwaitingChoice(
          msg.buttonId,
          msg.from,
          canal as Channel,
          supabase,
        )
        // El propio botón no es una incidencia: se marca y se sale.
        await supabase
          .from('intake_messages')
          .update({
            status: 'discarded',
            contact_channel_id: canal.id,
            is_incidence: false,
            triage_reason: 'Respuesta a la pregunta de los botones.',
          })
          .eq('id', fila.id)
        if (!resuelto) {
          console.warn('[intake/whatsapp] botón sin nada esperando:', msg.buttonId)
        }
        continue
      }

      // Escribió en vez de pulsar: lo que estaba en espera se añade a la
      // incidencia por la que le preguntamos, y este mensaje con ello.
      const destino = await flushAwaitingAsAppend(msg.from, canal as Channel, supabase)
      const resultado = destino
        ? await appendToIncidence(entrante, canal as Channel, destino, supabase, true)
        : await processIntakeMessage(entrante, canal as Channel, supabase)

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

  return Response.json({ ok: true, handled: mensajes.length })
}

/**
 * Remitente que todavía no está vinculado a ninguna comunidad. Se tría
 * igual —es justo lo que pedía el producto: que la bandeja llegue ya
 * ordenada— aunque aquí no haya despacho al que cobrarle la llamada. El
 * tope diario por número está en `triageIfPossible`.
 *
 * El acuse solo sale si parece una incidencia: contestar a un «gracias»
 * con un aviso de que nadie le conoce es ruido.
 */
async function handleDesconocido(
  mensaje: PendingMessage,
  supabase: SupabaseClient<Database>,
): Promise<void> {
  const triage = await triageIfPossible(
    {
      identifier: mensaje.from_identifier,
      text: (mensaje.body ?? '').trim(),
      abiertas: [],
      firmId: null,
    },
    supabase,
  )

  if (triage) {
    await supabase
      .from('intake_messages')
      .update({ is_incidence: triage.is_incidence, triage_reason: triage.reason ?? null })
      .eq('id', mensaje.id)
  }

  if (triage?.is_incidence === false) return

  // Sin vínculo no sabemos de qué comunidad habla. Se queda pendiente y el
  // acuse es deliberadamente genérico: no confirma ni desmiente que el
  // número esté dado de alta en ningún sitio.
  await sendWhatsAppText(mensaje.from_identifier, ACUSE_DESCONOCIDO)
}
