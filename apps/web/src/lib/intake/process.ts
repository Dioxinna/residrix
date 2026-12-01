import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { createSupabaseServiceClient } from '@/lib/supabase/server'
import {
  fallbackThreadTarget,
  provisionalTitle,
  type OpenIncidence,
} from './thread'

type Service = SupabaseClient<Database>

const CLASSIFY_PATH = '/api/ai/classify-incidence'
const OPEN_STATUSES = ['open', 'in_progress', 'pending_neighbor']

export interface PendingMessage {
  id: string
  source: string
  from_identifier: string
  body: string | null
}

export interface Channel {
  id: string
  firm_id: string
  community_id: string
  profile_id: string | null
  display_name: string | null
}

export type ProcessResult =
  | { kind: 'converted'; incidenceId: string }
  | { kind: 'appended'; incidenceId: string }
  | { kind: 'failed'; error: string }

/**
 * Convierte un mensaje ya vinculado en incidencia nueva, o lo añade al hilo
 * de una abierta. Corre con rol de servicio: las policies de incidences
 * exigen `reported_by = auth.uid()` y aquí no hay sesión de nadie.
 *
 * La autorización no la da RLS, la da el vínculo: `contact_channels` dice a
 * qué comunidad pertenece ese remitente, y lo creó un administrador de esa
 * firma a mano.
 */
export async function processIntakeMessage(
  mensaje: PendingMessage,
  canal: Channel,
  supabase: Service = createSupabaseServiceClient(),
): Promise<ProcessResult> {
  const cuerpo = (mensaje.body ?? '').trim()

  const destino = await resolveThreadTarget(supabase, canal)

  if (destino) {
    const { error } = await supabase.from('incidence_messages').insert({
      incidence_id: destino,
      sender_id: canal.profile_id,
      content: cuerpo || '(mensaje sin texto)',
      is_internal: false,
    })
    if (error) return { kind: 'failed', error: error.message }

    await supabase
      .from('intake_messages')
      .update({ status: 'appended', incidence_id: destino, contact_channel_id: canal.id })
      .eq('id', mensaje.id)

    return { kind: 'appended', incidenceId: destino }
  }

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
    })
    .select('id')
    .single()

  if (error || !incidencia) {
    return { kind: 'failed', error: error?.message ?? 'insert devolvió vacío' }
  }

  await supabase
    .from('intake_messages')
    .update({ status: 'converted', incidence_id: incidencia.id, contact_channel_id: canal.id })
    .eq('id', mensaje.id)

  // La IA afina título, categoría y urgencia después. Si falla, la
  // incidencia ya existe: se queda en «Otros» y media, que es recuperable.
  await requestClassification(incidencia.id, cuerpo)

  return { kind: 'converted', incidenceId: incidencia.id }
}

/**
 * ¿Continúa una conversación o abre una nueva? De momento manda la regla de
 * las 24 h sobre las incidencias abiertas de ese mismo remitente. Es
 * determinista y no cuesta una llamada de IA por mensaje entrante.
 */
async function resolveThreadTarget(supabase: Service, canal: Channel): Promise<string | null> {
  const { data } = await supabase
    .from('incidences')
    .select('id, title, created_at')
    .eq('external_contact_id', canal.id)
    .in('status', OPEN_STATUSES)
    .order('created_at', { ascending: false })
    .limit(10)

  return fallbackThreadTarget((data ?? []) as OpenIncidence[])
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
 * delante.
 */
export async function processPendingFor(
  identifier: string,
  source: string,
  canal: Channel,
  supabase: Service = createSupabaseServiceClient(),
): Promise<{ procesados: number; fallidos: number }> {
  const { data: pendientes } = await supabase
    .from('intake_messages')
    .select('id, source, from_identifier, body')
    .eq('from_identifier', identifier)
    .eq('source', source)
    .eq('status', 'pending')
    .order('received_at', { ascending: true })

  let procesados = 0
  let fallidos = 0

  for (const mensaje of pendientes ?? []) {
    const resultado = await processIntakeMessage(mensaje as PendingMessage, canal, supabase)
    if (resultado.kind === 'failed') {
      fallidos++
      await supabase
        .from('intake_messages')
        .update({ error: resultado.error })
        .eq('id', mensaje.id)
    } else {
      procesados++
    }
  }

  return { procesados, fallidos }
}
