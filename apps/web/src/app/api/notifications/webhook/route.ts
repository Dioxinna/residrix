import { timingSafeEqual } from 'node:crypto'
import type { Database } from '@residrix/supabase'
import { sendAnnouncementWhatsApp } from '@/lib/whatsapp/announcement'
import { createSupabaseServiceClient } from '@/lib/supabase/server'
import { dispatch } from '@/lib/notifications/dispatch'
import { notifyExternalReporter } from '@/lib/intake/reply'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

type Incidence = Database['public']['Tables']['incidences']['Row']
type IncidenceMessage = Database['public']['Tables']['incidence_messages']['Row']
type Announcement = Database['public']['Tables']['announcements']['Row']

type WebhookPayload =
  | { type: 'INSERT'; table: 'incidences'; record: Incidence; old_record: null }
  | { type: 'UPDATE'; table: 'incidences'; record: Incidence; old_record: Incidence }
  | { type: 'INSERT'; table: 'incidence_messages'; record: IncidenceMessage; old_record: null }
  | { type: 'INSERT'; table: 'announcements'; record: Announcement; old_record: null }

const STATUS_LABEL: Record<string, string> = {
  open: 'Abierta',
  in_progress: 'En curso',
  pending_neighbor: 'Pendiente del vecino',
  resolved: 'Resuelta',
  closed: 'Cerrada',
}

const CATEGORY_LABEL: Record<string, string> = {
  plumbing: 'Fontanería',
  electricity: 'Electricidad',
  cleaning: 'Limpieza',
  elevator: 'Ascensor',
  structure: 'Estructura',
  access: 'Acceso',
  noise: 'Ruido',
  other: 'Otros',
}

const URGENCY_LABEL: Record<string, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  critical: 'Crítica',
}

export async function POST(request: Request) {
  const secret = process.env.SUPABASE_WEBHOOK_SECRET
  if (!secret) {
    return Response.json({ error: 'Webhook secret not configured' }, { status: 500 })
  }

  const auth = request.headers.get('authorization') ?? ''
  const expected = `Bearer ${secret}`
  if (!authHeaderMatches(auth, expected)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let payload: WebhookPayload
  try {
    payload = (await request.json()) as WebhookPayload
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  try {
    if (payload.table === 'incidences' && payload.type === 'INSERT') {
      await handleNewIncidence(payload.record)
    } else if (
      payload.table === 'incidences' &&
      payload.type === 'UPDATE' &&
      payload.record.status !== payload.old_record.status
    ) {
      await handleStatusChange(payload.record, payload.old_record.status)
    } else if (payload.table === 'incidence_messages' && payload.type === 'INSERT') {
      await handleNewMessage(payload.record)
    } else if (payload.table === 'announcements' && payload.type === 'INSERT') {
      await handleNewAnnouncement(payload.record)
    } else {
      console.warn(`webhook: unhandled ${payload.type} on ${payload.table}`)
    }
  } catch (err) {
    console.error('Webhook handling failed:', err)
    return Response.json({ error: 'Handler error' }, { status: 500 })
  }

  return Response.json({ ok: true })
}

function authHeaderMatches(received: string, expected: string): boolean {
  const a = Buffer.from(received)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

async function handleNewIncidence(inc: Incidence) {
  const supabase = createSupabaseServiceClient()

  // Desde la 025 una incidencia puede ser de un piso en alquiler que no
  // está en ninguna comunidad nuestra: el despacho lo dice `firm_id`, y el
  // sitio, la vivienda.
  const { data: community } = inc.community_id
    ? await supabase.from('communities').select('name').eq('id', inc.community_id).single()
    : { data: null }

  const lugar: string = community?.name ?? (await propertyLabel(supabase, inc.property_id))

  const [{ data: reporter }, { data: admins }] = await Promise.all([
    inc.reported_by
      ? supabase.from('profiles').select('full_name').eq('id', inc.reported_by).single()
      : Promise.resolve({ data: null }),
    supabase
      .from('profiles')
      .select('id, full_name')
      .eq('firm_id', inc.firm_id)
      .eq('role', 'admin'),
  ])

  if (!admins || admins.length === 0) return

  const url = `${APP_URL}/incidencias/${inc.id}`
  const reporterName = reporter?.full_name ?? 'Un vecino'
  const category = CATEGORY_LABEL[inc.category] ?? inc.category
  const urgency = URGENCY_LABEL[inc.urgency] ?? inc.urgency

  await Promise.allSettled(
    admins.map((admin) =>
      dispatch({
        event: 'new_incidence',
        recipientUserId: admin.id,
        payload: {
          recipientName: admin.full_name,
          reporterName,
          communityName: lugar,
          title: inc.title,
          category,
          urgency,
          incidenceUrl: url,
          pushTitle: `Nueva incidencia en ${lugar}`,
          pushBody: `${reporterName}: ${inc.title}`,
          pushPath: `/incidencias/${inc.id}`,
        },
      }),
    ),
  )
}

async function handleStatusChange(inc: Incidence, oldStatus: string) {
  const supabase = createSupabaseServiceClient()
  const reporterId = inc.reported_by

  // Sin perfil no hay push ni correo. Puede ser una cuenta borrada, o una
  // incidencia que entró por WhatsApp de alguien que no tiene cuenta: en ese
  // caso la respuesta sale por el mismo canal por el que llegó.
  if (!reporterId) {
    const newLabel = STATUS_LABEL[inc.status] ?? inc.status
    await notifyExternalReporter(
      inc,
      {
        texto: `Tu aviso #${inc.reference} («${inc.title}») ha pasado a: ${newLabel}.`,
        reference: inc.reference,
        novedad: `ha pasado a ${newLabel}`,
      },
      supabase,
    )
    return
  }

  const { data: reporter } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', reporterId)
    .single()

  const url = `${APP_URL}/incidencias/${inc.id}`
  const oldLabel = STATUS_LABEL[oldStatus] ?? oldStatus
  const newLabel = STATUS_LABEL[inc.status] ?? inc.status

  await dispatch({
    event: 'status_change',
    recipientUserId: reporterId,
    payload: {
      recipientName: reporter?.full_name ?? 'vecino',
      title: inc.title,
      oldStatus: oldLabel,
      newStatus: newLabel,
      incidenceUrl: url,
      pushTitle: `Cambio de estado: ${newLabel}`,
      pushBody: inc.title,
      pushPath: `/incidencias/${inc.id}`,
    },
  })
}

async function handleNewMessage(msg: IncidenceMessage) {
  if (msg.is_internal) return

  const supabase = createSupabaseServiceClient()
  const senderId = msg.sender_id

  const { data: inc } = await supabase
    .from('incidences')
    .select('id, reference, title, community_id, firm_id, property_id, reported_by, external_contact_id')
    .eq('id', msg.incidence_id)
    .single()

  if (!inc) return


  // sender_id es nulo cuando el mensaje llegó por WhatsApp de alguien sin
  // cuenta. A efectos de a quién avisar cuenta como vecino: va al despacho.
  const { data: sender } = senderId
    ? await supabase.from('profiles').select('full_name, role').eq('id', senderId).single()
    : { data: null }

  const senderRole = sender?.role ?? (senderId ? undefined : 'neighbor')

  // Respuesta del despacho a quien no tiene cuenta: sale por el canal de
  // origen, porque no hay perfil al que mandarle push ni correo.
  if (senderId && senderRole === 'admin' && !inc.reported_by) {
    await notifyExternalReporter(
      inc,
      {
        texto: `Sobre tu aviso #${inc.reference} — ${sender?.full_name ?? 'Tu administrador'}: ${msg.content}`,
        reference: inc.reference,
        novedad: 'tiene una respuesta de tu administrador',
      },
      supabase,
    )
    return
  }

  const recipients = await resolveMessageRecipients(supabase, inc, inc.firm_id, senderId, senderRole)
  if (recipients.length === 0) return

  const url = `${APP_URL}/incidencias/${inc.id}`
  const senderName = sender?.full_name ?? (senderId ? 'Alguien' : 'Un vecino por WhatsApp')
  const preview = msg.content.length > 140 ? msg.content.slice(0, 140) + '…' : msg.content

  await Promise.allSettled(
    recipients.map((r) =>
      dispatch({
        event: 'new_message',
        recipientUserId: r.id,
        payload: {
          recipientName: r.full_name,
          senderName,
          incidenceTitle: inc.title,
          messagePreview: preview,
          incidenceUrl: url,
          pushTitle: `${senderName} en "${inc.title}"`,
          pushBody: preview,
          pushPath: `/incidencias/${inc.id}`,
        },
      }),
    ),
  )
}

async function resolveMessageRecipients(
  supabase: ReturnType<typeof createSupabaseServiceClient>,
  inc: { reported_by: string | null; community_id: string | null },
  firmId: string,
  senderId: string | null,
  senderRole: string | undefined,
): Promise<{ id: string; full_name: string }[]> {
  if (senderRole === 'neighbor' || senderRole === 'tenant' || senderRole === 'president') {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name')
      .eq('firm_id', firmId)
      .eq('role', 'admin')
    return data ?? []
  }
  if (!inc.reported_by) return []
  const { data } = await supabase
    .from('profiles')
    .select('id, full_name')
    .eq('id', inc.reported_by)
  return (data ?? []).filter((r) => r.id !== senderId)
}

async function handleNewAnnouncement(ann: Announcement) {
  const supabase = createSupabaseServiceClient()

  const { data: community } = await supabase
    .from('communities')
    .select('name, firm_id')
    .eq('id', ann.community_id)
    .single()
  if (!community) return

  const recipientQuery = supabase
    .from('profiles')
    .select('id, full_name')
    .eq('community_id', ann.community_id)
  // Al autor no se le avisa de su propio comunicado, salvo que ya no exista.
  const { data: recipients } = ann.author_id
    ? await recipientQuery.neq('id', ann.author_id)
    : await recipientQuery

  // WhatsApp primero y aparte de `dispatch`: va a toda la comunidad, tenga o
  // no cuenta el vecino, que es el motivo de hacerlo. `dispatch` solo sabe
  // avisar a un usuario registrado.
  const whatsapp = await sendAnnouncementWhatsApp(
    supabase,
    ann.community_id,
    {
      communityName: community.name,
      title: ann.title,
      body: ann.body,
      severity: (ann.severity as 'info' | 'warning' | 'urgent') ?? 'info',
    },
    { announcementId: ann.id, firmId: community.firm_id },
  )
  if (whatsapp.aceptados > 0) {
    // Aceptados, no entregados: lo segundo lo dirán los webhooks de estado.
    console.log(`[comunicado] ${whatsapp.aceptados} aceptados por WhatsApp`)
  }

  if (!recipients || recipients.length === 0) return

  const url = `${APP_URL}/incidencias` // mobile-only entity; web link is best-effort
  const preview = ann.body.length > 140 ? ann.body.slice(0, 140) + '…' : ann.body
  const severity = (ann.severity as 'info' | 'warning' | 'urgent') ?? 'info'
  const sevTag = severity === 'urgent' ? '🚨 ' : severity === 'warning' ? '⚠️ ' : ''

  await Promise.allSettled(
    recipients.map((r) =>
      dispatch({
        event: 'new_announcement',
        recipientUserId: r.id,
        payload: {
          recipientName: r.full_name,
          communityName: community.name,
          title: ann.title,
          body: ann.body,
          severity,
          announcementUrl: url,
          pushTitle: `${sevTag}${community.name}`,
          pushBody: `${ann.title} — ${preview}`,
          // Los comunicados no tienen pantalla propia en el móvil: van en el
          // feed de inicio.
          pushPath: '/(tabs)',
        },
      }),
    ),
  )
}

/**
 * Cómo se nombra el sitio de una incidencia que no cuelga de ninguna
 * comunidad: por su vivienda. Sin eso, los avisos de un piso suelto
 * llegarían sin decir de dónde son.
 */
async function propertyLabel(
  supabase: ReturnType<typeof createSupabaseServiceClient>,
  propertyId: string | null,
): Promise<string> {
  if (!propertyId) return 'Sin comunidad'
  const { data } = await supabase
    .from('properties')
    .select('unit_number, address')
    .eq('id', propertyId)
    .maybeSingle()
  if (!data) return 'Sin comunidad'
  return data.address ? `${data.unit_number} · ${data.address}` : data.unit_number
}
