import { createSupabaseServerClient, createSupabaseServiceClient } from '@/lib/supabase/server'
import { firmHasFeature } from '@/lib/auth/feature-gate'
import { sendWorkOrder, FAILURE_TEXT } from '@/lib/providers/dispatch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ id: string }>
}

/**
 * «Avisar al proveedor» desde el detalle de la incidencia.
 *
 * Solo admin: mandar un parte es encargar una obra que se le factura a la
 * comunidad, y eso no lo hace un president ni un vecino. La incidencia se
 * lee con el cliente de sesión para que RLS confirme que es de su despacho
 * antes de que el cliente de servicio escriba nada.
 */
export async function POST(request: Request, context: RouteContext) {
  if (!(await firmHasFeature('providers'))) {
    return Response.json({ error: 'Los proveedores no están en tu plan' }, { status: 403 })
  }

  const { id } = await context.params

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, firm_id')
    .eq('id', user.id)
    .single()
  if (!profile || profile.role !== 'admin' || !profile.firm_id) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { data: inc } = await supabase
    .from('incidences')
    .select('id')
    .eq('id', id)
    .maybeSingle()
  if (!inc) return Response.json({ error: 'Incidencia no encontrada' }, { status: 404 })

  let body: { providerId?: unknown } = {}
  try {
    body = (await request.json()) as { providerId?: unknown }
  } catch {
    // Sin cuerpo se usa el predeterminado del tipo sugerido.
  }
  const providerId = typeof body.providerId === 'string' ? body.providerId : undefined

  const service = createSupabaseServiceClient()
  const resultado = await sendWorkOrder(service, {
    incidenceId: id,
    providerId,
    trigger: 'manual',
    sentBy: user.id,
  })

  if (!resultado.ok) {
    return Response.json(
      { error: FAILURE_TEXT[resultado.reason], reason: resultado.reason },
      { status: resultado.reason === 'not_found' ? 404 : 409 },
    )
  }

  return Response.json({ ok: true, providerName: resultado.providerName })
}
