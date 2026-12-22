import { createSupabaseServiceClient } from '@/lib/supabase/server'
import { checkRateLimit, ipFromRequest, rateLimited, RATE_LIMITS } from '@/lib/ratelimit'

export const runtime = 'nodejs'

interface Body {
  firm_name?: string
  firm_phone?: string
  full_name?: string
  email?: string
  password?: string
  community?: {
    name?: string
    address?: string
    city?: string
    postal_code?: string
    units_count?: number
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request: Request) {
  const ip = ipFromRequest(request)
  const rl = await checkRateLimit(RATE_LIMITS.signupFirm, ip)
  if (!rl.success) {
    return rateLimited(rl, 'Demasiados intentos de registro. Espera unos minutos.')
  }

  let body: Body
  try {
    body = (await request.json()) as Body
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const firm_name = body.firm_name?.trim()
  const firm_phone = body.firm_phone?.trim() || null
  const full_name = body.full_name?.trim()
  const email = body.email?.trim().toLowerCase()
  const password = body.password

  if (!firm_name) return Response.json({ error: 'Nombre del despacho requerido' }, { status: 400 })
  if (!full_name) return Response.json({ error: 'Tu nombre es requerido' }, { status: 400 })
  if (!email || !EMAIL_RE.test(email)) return Response.json({ error: 'Email inválido' }, { status: 400 })
  if (!password || password.length < 8) {
    return Response.json({ error: 'La contraseña debe tener al menos 8 caracteres' }, { status: 400 })
  }

  // La primera comunidad entra con el alta. Antes el despacho aterrizaba en
  // un panel vacío y tenía que volver a teclear lo mismo en otra pantalla;
  // peor todavía, alguno escribía el nombre del edificio en «nombre del
  // despacho» porque era el único hueco que había.
  const com = {
    name: body.community?.name?.trim(),
    address: body.community?.address?.trim(),
    city: body.community?.city?.trim(),
    postal_code: body.community?.postal_code?.trim(),
    units_count: Number(body.community?.units_count),
  }
  if (!com.name || !com.address || !com.city || !com.postal_code) {
    return Response.json({ error: 'Faltan datos de la comunidad' }, { status: 400 })
  }
  // Las unidades son lo que se factura: un cero silencioso aquí sale gratis.
  if (!Number.isInteger(com.units_count) || com.units_count < 1) {
    return Response.json(
      { error: 'Di cuántas viviendas y locales tiene la comunidad' },
      { status: 400 },
    )
  }

  const supabase = createSupabaseServiceClient()

  const { data: existingFirm } = await supabase
    .from('firms')
    .select('id')
    .eq('email', email)
    .maybeSingle()
  if (existingFirm) {
    return Response.json({ error: 'Ya existe un despacho con este email' }, { status: 409 })
  }

  const { data: firmInsert, error: firmError } = await supabase
    .from('firms')
    .insert({ name: firm_name, email, phone: firm_phone })
    .select('id')
    .single()
  if (firmError || !firmInsert) {
    return Response.json({ error: firmError?.message ?? 'No se pudo crear el despacho' }, { status: 500 })
  }
  const firmId = firmInsert.id

  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name },
    app_metadata: { role: 'admin' },
  })
  if (createError || !created.user) {
    await supabase.from('firms').delete().eq('id', firmId)
    const message = createError?.message.toLowerCase().includes('already')
      ? 'Ya existe una cuenta con este email'
      : createError?.message ?? 'No se pudo crear la cuenta'
    return Response.json({ error: message }, { status: createError?.status ?? 500 })
  }

  const userId = created.user.id

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ role: 'admin', firm_id: firmId, full_name })
    .eq('id', userId)

  if (profileError) {
    await supabase.auth.admin.deleteUser(userId)
    await supabase.from('firms').delete().eq('id', firmId)
    return Response.json({ error: 'No se pudo completar el registro' }, { status: 500 })
  }

  // La comunidad va al final: si falla, se deshace todo. Un despacho creado
  // a medias deja el email ocupado y el siguiente intento choca con el 409.
  const { error: communityError } = await supabase.from('communities').insert({
    firm_id: firmId,
    name: com.name,
    address: com.address,
    city: com.city,
    postal_code: com.postal_code,
    units_count: com.units_count,
  })

  if (communityError) {
    await supabase.auth.admin.deleteUser(userId)
    await supabase.from('firms').delete().eq('id', firmId)
    // El límite de unidades lo decide un trigger, y con un despacho recién
    // creado solo puede saltar si pide más de las gratis.
    const message = communityError.message.includes('COMMUNITY_LIMIT_REACHED')
      ? 'Esa comunidad tiene más unidades de las que cubre el plan gratuito.'
      : 'No se pudo crear la comunidad'
    return Response.json({ error: message }, { status: 400 })
  }

  return Response.json({ ok: true })
}
