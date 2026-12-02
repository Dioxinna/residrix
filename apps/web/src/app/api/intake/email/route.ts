import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { createSupabaseServiceClient } from '@/lib/supabase/server'
import { verifySvixSignature, parseInboundEvent } from '@/lib/email/inbound'
import { fetchReceivedEmail, sendEmailReply } from '@/lib/email/client'
import {
  processIntakeMessage,
  processPendingFor,
  type Channel,
  type PendingMessage,
} from '@/lib/intake/process'
import {
  extractJoinCode,
  findDestinationByCode,
  findDestinationByEmail,
  ensureChannel,
} from '@/lib/intake/attribution'
import { triageIfPossible } from '@/lib/intake/triage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ASUNTO = 'Tu aviso a la administración'

const PIDE_CODIGO =
  'Hemos recibido tu correo. Para poder atenderlo necesitamos saber de qué comunidad ' +
  'escribes: contéstanos con el código de seis caracteres que te ha facilitado tu ' +
  'administrador de fincas. Si es urgente, llámale directamente.'

const CODIGO_NO_VALE =
  'Ese código no nos consta. Comprueba con tu administrador de fincas que es el de tu ' +
  'comunidad y vuelve a enviárnoslo.'

/**
 * Correo entrante de Resend. Mismo recorrido que WhatsApp —se guarda, se
 * atribuye, se tría y se convierte— sobre la misma capa de entrada, que
 * para eso se hizo agnóstica del canal.
 *
 * Dos diferencias que no son de forma:
 *
 *   - El webhook trae solo metadatos, así que el cuerpo se pide aparte.
 *   - Un «De:» se falsifica escribiéndolo. La dirección solo se usa para
 *     atribuir si el correo viene autenticado; si no, se le pide el
 *     código aunque le conozcamos.
 */
export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET
  if (!secret) {
    console.error('[intake/email] RESEND_WEBHOOK_SECRET sin configurar')
    return Response.json({ error: 'Not configured' }, { status: 500 })
  }

  const rawBody = await request.text()
  const firmado = verifySvixSignature(
    rawBody,
    {
      id: request.headers.get('svix-id'),
      timestamp: request.headers.get('svix-timestamp'),
      signature: request.headers.get('svix-signature'),
    },
    secret,
  )
  if (!firmado) {
    return Response.json({ error: 'Bad signature' }, { status: 401 })
  }

  let payload: unknown
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const evento = parseInboundEvent(payload)
  // Por el mismo webhook entran los eventos de envío. No son nada aquí.
  if (!evento) return Response.json({ ok: true, handled: 0 })

  const supabase = createSupabaseServiceClient()

  try {
    const correo = await fetchReceivedEmail(evento.emailId)
    if (!correo) {
      // Sin cuerpo no hay incidencia que crear. Resend lo guarda y se
      // puede reintentar desde su panel, así que no se pierde.
      return Response.json({ ok: true, handled: 0, reason: 'sin cuerpo' }, { status: 200 })
    }

    const cuerpo = [evento.subject, correo.body].filter(Boolean).join('\n\n').trim()

    const { data: fila, error } = await supabase
      .from('intake_messages')
      .insert({
        source: 'email',
        external_id: evento.emailId,
        from_identifier: evento.from,
        to_identifier: evento.to[0] ?? null,
        body: cuerpo,
        raw: { ...evento, auth: correo.authDetail } as unknown as never,
      })
      .select('id')
      .single()

    // Reentrega del mismo correo: ya lo tratamos.
    if (error) {
      if (error.code !== '23505') {
        console.error('[intake/email] no se pudo guardar:', error.message)
      }
      return Response.json({ ok: true, handled: 0 })
    }

    const entrante: PendingMessage = {
      id: fila.id,
      source: 'email',
      from_identifier: evento.from,
      body: cuerpo,
      media_paths: [],
    }

    const { data: canal } = await supabase
      .from('contact_channels')
      .select('id, kind, firm_id, community_id, property_id, profile_id, display_name')
      .eq('kind', 'email')
      .eq('identifier', evento.from)
      .maybeSingle()

    if (canal) {
      const resultado = await processIntakeMessage(entrante, canal as Channel, supabase)
      if (resultado.kind === 'failed') {
        console.error('[intake/email] conversión falló:', resultado.error)
        await supabase.from('intake_messages').update({ error: resultado.error }).eq('id', fila.id)
      }
      return Response.json({ ok: true, handled: 1 })
    }

    await handleDesconocido(entrante, correo.authenticated, correo.authDetail, supabase)
    return Response.json({ ok: true, handled: 1 })
  } catch (err) {
    // Resend reintenta, y el índice único evita que el reintento duplique.
    console.error('[intake/email] descartado por error:', err)
    return Response.json({ ok: true, handled: 0 })
  }
}

async function handleDesconocido(
  mensaje: PendingMessage,
  autenticado: boolean,
  authDetail: string,
  supabase: SupabaseClient<Database>,
): Promise<void> {
  const cuerpo = (mensaje.body ?? '').trim()

  // ---- 1. ¿Es un código? ----
  const codigo = extractJoinCode(cuerpo)
  if (codigo) {
    const destino = await findDestinationByCode(codigo, supabase)

    await supabase
      .from('intake_messages')
      .update({
        status: 'discarded',
        is_incidence: false,
        triage_reason: destino ? 'Código de alta.' : 'Código de alta que no existe.',
      })
      .eq('id', mensaje.id)

    if (!destino) {
      await sendEmailReply(mensaje.from_identifier, ASUNTO, CODIGO_NO_VALE)
      return
    }

    const canal = await ensureChannel(
      mensaje.from_identifier,
      {
        communityId: destino.communityId,
        firmId: destino.firmId,
        propertyId: destino.propertyId,
      },
      supabase,
      'email',
    )
    if (!canal) return

    await sendEmailReply(
      mensaje.from_identifier,
      ASUNTO,
      `Listo, te hemos asociado a ${destino.name}. Cuéntanos qué ocurre y lo registramos como aviso.`,
    )
    await processPendingFor(mensaje.from_identifier, 'email', canal, supabase)
    return
  }

  // ---- 2. ¿Reconocemos la dirección? ----
  // Solo si el correo viene autenticado: escribir «De: vecina@…» no
  // cuesta nada, y sin esta comprobación cualquiera abriría incidencias
  // en nombre de quien quisiera.
  if (autenticado) {
    const destino = await findDestinationByEmail(mensaje.from_identifier, supabase)
    if (destino) {
      const canal = await ensureChannel(
        mensaje.from_identifier,
        {
          communityId: destino.communityId,
          firmId: destino.firmId,
          propertyId: destino.propertyId,
        },
        supabase,
        'email',
      )
      if (canal) {
        await processIntakeMessage(mensaje, canal, supabase)
        return
      }
    }
  } else {
    console.warn(`[intake/email] ${mensaje.from_identifier} sin autenticar (${authDetail})`)
    await supabase
      .from('intake_messages')
      .update({ error: `remitente sin autenticar: ${authDetail}` })
      .eq('id', mensaje.id)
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

  if (triage?.is_incidence === false) return

  await sendEmailReply(mensaje.from_identifier, ASUNTO, PIDE_CODIGO)
}
