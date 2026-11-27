import { createSupabaseServerClient, createSupabaseServiceClient } from '@/lib/supabase/server'
import { checkRateLimit, ipFromRequest, rateLimited, RATE_LIMITS } from '@/lib/ratelimit'

/**
 * Borrado de la propia cuenta (RGPD art. 17 y App Store 5.1.1(v)).
 *
 * Borra al usuario de auth.users; su fila de profiles cae por cascada y las
 * referencias de lo que escribió quedan a NULL (migración 016), así que la
 * comunidad conserva el histórico sin el dato personal.
 *
 * El administrador de un despacho no se borra por aquí: arrastraría
 * comunidades, vecinos y una suscripción activa. Ese caso se atiende a mano.
 */
export async function POST(request: Request) {
  const ip = ipFromRequest(request)
  const rl = await checkRateLimit(RATE_LIMITS.deleteAccount, ip)
  if (!rl.success) {
    return rateLimited(rl, 'Demasiados intentos. Espera unos minutos.')
  }

  // La web autentica por cookie; la app móvil manda el access token en la
  // cabecera. La misma ruta sirve a las dos.
  const bearer = request.headers.get('authorization')?.replace(/^Bearer /i, '')
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = bearer ? await supabase.auth.getUser(bearer) : await supabase.auth.getUser()

  if (!user) {
    return Response.json({ error: 'No has iniciado sesión' }, { status: 401 })
  }

  let body: { confirmation?: string }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  // La confirmación escrita evita que un clic accidental —o una petición
  // ajena que llegue con la cookie— borre la cuenta.
  if (body.confirmation?.trim().toUpperCase() !== 'ELIMINAR') {
    return Response.json({ error: 'Confirmación incorrecta' }, { status: 400 })
  }

  const service = createSupabaseServiceClient()

  const { data: profile, error: profileError } = await service
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profileError) {
    console.error('Delete account: profile lookup failed', profileError)
    return Response.json({ error: 'No se pudo eliminar la cuenta' }, { status: 500 })
  }

  if (profile.role === 'admin') {
    return Response.json(
      {
        error:
          'Las cuentas de administrador no se eliminan desde aquí porque gestionan comunidades y una suscripción. Escríbenos a soporte@residrix.com y lo hacemos contigo.',
      },
      { status: 409 },
    )
  }

  const { error: deleteError } = await service.auth.admin.deleteUser(user.id)

  if (deleteError) {
    console.error('Delete account: deleteUser failed', deleteError)
    return Response.json({ error: 'No se pudo eliminar la cuenta' }, { status: 500 })
  }

  // La sesión del navegador sigue viva hasta que se limpian las cookies.
  // Con bearer token no hay cookie que limpiar: la app cierra sesión sola.
  if (!bearer) await supabase.auth.signOut()

  return Response.json({ ok: true })
}
