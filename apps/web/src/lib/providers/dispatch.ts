import { render } from '@react-email/render'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { resend, getFromAddress } from '@/lib/notifications/resend'
import { WorkOrderEmail } from '@/lib/notifications/emails/WorkOrder'
import { buildWorkOrder, formatWorkReference, CATEGORY_WORK_LABEL } from './work-order'

/**
 * Mandar el parte de trabajo al proveedor, por el botón o por el automático.
 *
 * Dos cosas que no son obvias:
 *
 *   - La fila del registro se escribe ANTES de enviar. El índice parcial de
 *     la 028 es el cerrojo que impide que dos clasificaciones a la vez
 *     saquen dos avisos, y un select previo no lo impediría. Si el envío
 *     falla, la fila se borra; si el proceso se cae entre el envío y el
 *     borrado, queda una fila que dice que salió algo que salió de verdad,
 *     que es el lado seguro del error cuando lo que cuesta dinero es mandar
 *     dos veces.
 *
 *   - Cuando el automático no puede salir, lo dice en el hilo. Un despacho
 *     que enciende el interruptor y no se entera de que le falta el
 *     fontanero predeterminado cree que está cubierto y no lo está.
 */

export type DispatchFailure =
  | 'no_suggestion'
  | 'no_default'
  | 'not_found'
  | 'no_email'
  | 'already_sent'
  | 'send_failed'

export type DispatchOutcome =
  | { ok: true; providerName: string; providerId: string; subject: string }
  | { ok: false; reason: DispatchFailure }

/** Por qué no salió, en castellano, para la pantalla y para el hilo. */
export const FAILURE_TEXT: Record<DispatchFailure, string> = {
  no_suggestion: 'La incidencia no tiene un tipo de proveedor asignado.',
  no_default: 'No hay un proveedor predeterminado para ese tipo.',
  not_found: 'Ese proveedor ya no está en tu directorio.',
  no_email: 'Ese proveedor no tiene correo: avísale por teléfono.',
  already_sent: 'Ya se le avisó automáticamente de esta incidencia.',
  send_failed: 'El correo no llegó a salir. Inténtalo de nuevo.',
}

type ProviderRow = Database['public']['Tables']['providers']['Row']

function unoSolo<T>(valor: unknown): T | null {
  if (Array.isArray(valor)) return (valor[0] as T | undefined) ?? null
  return (valor as T | null) ?? null
}

export interface SendWorkOrderInput {
  incidenceId: string
  /** El proveedor elegido a mano. Sin él se usa el predeterminado del tipo. */
  providerId?: string
  trigger: 'manual' | 'auto_critical'
  /** Quién le dio al botón. Nulo en el automático: no hay nadie detrás. */
  sentBy?: string | null
}

export async function sendWorkOrder(
  supabase: SupabaseClient<Database>,
  input: SendWorkOrderInput,
): Promise<DispatchOutcome> {
  const { data: inc } = await supabase
    .from('incidences')
    .select(
      'id, firm_id, reference, title, description, category, urgency, ai_suggested_provider, property_id, communities(name, address), firms(name, email, phone)',
    )
    .eq('id', input.incidenceId)
    .single()

  if (!inc) return { ok: false, reason: 'not_found' }

  const provider = await pickProvider(supabase, inc.firm_id, input.providerId, inc.ai_suggested_provider)
  if (!provider.ok) return provider
  if (!provider.row.email) return { ok: false, reason: 'no_email' }

  const comunidad = inc.communities as { name: string; address: string | null } | null
  // `firms` llega como array o como objeto según cómo tipe el embed la
  // generación: se normaliza aquí en vez de confiar en una de las dos formas.
  const despacho = unoSolo<{ name: string; email: string; phone: string | null }>(inc.firms)

  // Un alquiler suelto no cuelga de ninguna comunidad: el sitio es el piso.
  let lugar = comunidad?.name ?? 'Vivienda en alquiler'
  let unit: string | null = null
  let address = comunidad?.address ?? null
  if (inc.property_id) {
    const { data: piso } = await supabase
      .from('properties')
      .select('unit_number, address, city, postal_code, communities(name, address)')
      .eq('id', inc.property_id)
      .maybeSingle()
    if (piso) {
      unit = piso.unit_number
      const suComunidad = piso.communities as { name: string; address: string | null } | null
      // El piso suelto no tiene nombre de comunidad: su dirección es el sitio.
      const suyo = [piso.address, piso.postal_code, piso.city].filter(Boolean).join(', ') || null
      lugar = comunidad?.name ?? suComunidad?.name ?? suyo ?? lugar
      address = address ?? suComunidad?.address ?? suyo
    }
  }

  // El automático no tiene persona detrás, así que contesta al despacho.
  const replyTo = input.sentBy
    ? ((await supabase.auth.admin.getUserById(input.sentBy)).data?.user?.email ??
      despacho?.email ??
      getFromAddress())
    : (despacho?.email ?? getFromAddress())

  const orden = buildWorkOrder({
    reference: inc.reference,
    title: inc.title,
    description: inc.description,
    category: inc.category,
    urgency: inc.urgency,
    lugar,
    address,
    unit,
    firmName: despacho?.name ?? 'La administración de tu finca',
    firmPhone: despacho?.phone ?? null,
    replyTo,
    trigger: input.trigger,
  })

  // Primero la reserva, que es lo que impide el doble desplazamiento.
  const { data: fila, error: logError } = await supabase
    .from('incidence_dispatches')
    .insert({
      incidence_id: inc.id,
      firm_id: inc.firm_id,
      provider_id: provider.row.id,
      provider_name: provider.row.name,
      provider_type: provider.row.provider_type,
      provider_email: provider.row.email,
      channel: 'email',
      trigger: input.trigger,
      sent_by: input.sentBy ?? null,
      subject: orden.subject,
      body: orden.body,
    })
    .select('id')
    .single()

  if (logError || !fila) {
    // 23505: el índice parcial de la 028. El automático ya salió una vez.
    if (logError?.code === '23505') return { ok: false, reason: 'already_sent' }
    console.error('[provider-dispatch] no se pudo registrar el parte:', logError)
    return { ok: false, reason: 'send_failed' }
  }

  const enviado = await enviarCorreo(provider.row.email, replyTo, orden, {
    reference: inc.reference,
    categoria: CATEGORY_WORK_LABEL[inc.category] ?? 'Sin clasificar',
    providerName: provider.row.name,
  })

  if (!enviado) {
    await supabase.from('incidence_dispatches').delete().eq('id', fila.id)
    return { ok: false, reason: 'send_failed' }
  }

  await anotarEnHilo(
    supabase,
    inc.id,
    input.sentBy ?? null,
    input.trigger === 'auto_critical'
      ? `Parte ${formatWorkReference(inc.reference)} enviado automáticamente a ${provider.row.name} (${provider.row.email}) por ser crítica.`
      : `Parte ${formatWorkReference(inc.reference)} enviado a ${provider.row.name} (${provider.row.email}).`,
  )

  return { ok: true, providerName: provider.row.name, providerId: provider.row.id, subject: orden.subject }
}

type PickResult = { ok: true; row: ProviderRow } | { ok: false; reason: DispatchFailure }

async function pickProvider(
  supabase: SupabaseClient<Database>,
  firmId: string,
  providerId: string | undefined,
  suggestedType: string | null,
): Promise<PickResult> {
  if (providerId) {
    const { data } = await supabase
      .from('providers')
      .select('*')
      .eq('id', providerId)
      .eq('firm_id', firmId)
      .maybeSingle()
    return data ? { ok: true, row: data } : { ok: false, reason: 'not_found' }
  }

  if (!suggestedType) return { ok: false, reason: 'no_suggestion' }

  const { data } = await supabase
    .from('providers')
    .select('*')
    .eq('firm_id', firmId)
    .eq('provider_type', suggestedType)
    .eq('is_default', true)
    .maybeSingle()

  return data ? { ok: true, row: data } : { ok: false, reason: 'no_default' }
}

async function enviarCorreo(
  to: string,
  replyTo: string,
  orden: { subject: string; body: string },
  datos: { reference: number | null; categoria: string; providerName: string },
): Promise<boolean> {
  if (!resend) {
    console.warn('[provider-dispatch] RESEND_API_KEY sin configurar: no se envía nada')
    return false
  }

  try {
    const el = WorkOrderEmail({
      providerName: datos.providerName,
      reference: formatWorkReference(datos.reference),
      categoria: datos.categoria,
      cuerpo: orden.body,
    })
    const { error } = await resend.emails.send({
      from: getFromAddress(),
      to,
      replyTo,
      subject: orden.subject,
      html: await render(el),
      text: orden.body,
    })
    if (error) {
      console.error('[provider-dispatch] resend:', error.message)
      return false
    }
    return true
  } catch (err) {
    console.error('[provider-dispatch] envío falló:', err)
    return false
  }
}

/**
 * Nota interna en el hilo de la incidencia. `is_internal` la deja fuera del
 * aviso al vecino (lo comprueba handleNewMessage) y fuera de su vista, así
 * que es el sitio donde el administrador se encuentra lo que pasó sin que
 * haya que montar un tipo de notificación nuevo.
 */
async function anotarEnHilo(
  supabase: SupabaseClient<Database>,
  incidenceId: string,
  senderId: string | null,
  texto: string,
) {
  const { error } = await supabase.from('incidence_messages').insert({
    incidence_id: incidenceId,
    sender_id: senderId,
    content: texto,
    is_internal: true,
  })
  if (error) console.error('[provider-dispatch] no se pudo anotar en el hilo:', error)
}

/**
 * El camino automático: solo desde la clasificación de la IA, que es la que
 * decide que algo es crítico. Un cambio a crítica hecho a mano no dispara
 * nada, porque el administrador está delante y tiene el botón.
 */
export async function autoDispatchIfCritical(
  supabase: SupabaseClient<Database>,
  incidenceId: string,
  firmId: string,
): Promise<DispatchOutcome | null> {
  const { data: firm } = await supabase
    .from('firms')
    .select('auto_dispatch_critical')
    .eq('id', firmId)
    .single()

  if (!firm?.auto_dispatch_critical) return null

  const resultado = await sendWorkOrder(supabase, { incidenceId, trigger: 'auto_critical' })

  // Que el automático esté encendido y no haya salido es información: sin
  // esto el despacho se cree cubierto. `already_sent` no se anota porque no
  // es un problema, es el cerrojo haciendo su trabajo.
  if (!resultado.ok && resultado.reason !== 'already_sent') {
    await anotarEnHilo(
      supabase,
      incidenceId,
      null,
      `No se pudo avisar al proveedor automáticamente. ${FAILURE_TEXT[resultado.reason]}`,
    )
  }

  return resultado
}
