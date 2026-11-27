import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // API routes manage their own auth and must return JSON status codes,
  // never redirect to /login.
  if (pathname.startsWith('/api/')) {
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Rutas públicas: landing en /, login, signup, alta por invitación, auth
  const isPublic =
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup') ||
    pathname.startsWith('/unirme') ||
    pathname.startsWith('/legal') ||
    pathname.startsWith('/auth')

  if (!user && !isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (!user) return supabaseResponse

  // El rol viaja en app_metadata, que solo escribe el service role. No usamos
  // user_metadata: el propio usuario puede modificarlo con updateUser(), así
  // que serviría para colarse en el panel de administrador.
  let role = (user.app_metadata as { role?: string } | undefined)?.role

  // Usuarios anteriores a la migración 015 no tienen el rol en el token. Sin
  // este fallback entrarían en bucle: el proxy los mandaría al panel y
  // requireAdmin(), que sí mira profiles, los devolvería al portal.
  if (!role) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()
    role = profile?.role ?? 'admin'
  }

  const isResident = role !== 'admin'
  const home = isResident ? '/vecino' : '/dashboard'

  // Ya autenticado: las puertas de entrada llevan a su zona.
  if (pathname === '/' || pathname === '/login' || pathname === '/signup' || pathname.startsWith('/unirme')) {
    const url = request.nextUrl.clone()
    url.pathname = home
    url.search = ''
    return NextResponse.redirect(url)
  }

  // Rutas visibles para cualquier autenticado, sea cual sea su rol. Sin esta
  // excepción, /sin-comunidad rebotaría al portal y el portal volvería aquí.
  if (pathname.startsWith('/sin-comunidad') || pathname.startsWith('/legal')) {
    return supabaseResponse
  }

  // Cada rol, en su zona.
  const inResidentArea = pathname === '/vecino' || pathname.startsWith('/vecino/')
  if (isResident !== inResidentArea) {
    const url = request.nextUrl.clone()
    url.pathname = home
    url.search = ''
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
