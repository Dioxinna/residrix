import { createSupabaseServiceClient } from '@/lib/supabase/server'
import { verifyMetaSignature, parseIncomingMessages } from '@/lib/whatsapp/webhook'
import { sendWhatsAppText } from '@/lib/whatsapp/client'
import { processIntakeMessage, type Channel } from '@/lib/intake/process'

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

      const { data: canal } = await supabase
        .from('contact_channels')
        .select('id, firm_id, community_id, profile_id, display_name')
        .eq('kind', 'whatsapp')
        .eq('identifier', msg.from)
        .maybeSingle()

      if (!canal) {
        // Sin vínculo no sabemos de qué comunidad habla. Se queda pendiente
        // y el acuse es deliberadamente genérico: no confirma ni desmiente
        // que el número esté dado de alta en ningún sitio.
        await sendWhatsAppText(msg.from, ACUSE_DESCONOCIDO)
        continue
      }

      const resultado = await processIntakeMessage(
        { id: fila.id, source: 'whatsapp', from_identifier: msg.from, body: msg.body },
        canal as Channel,
        supabase,
      )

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
