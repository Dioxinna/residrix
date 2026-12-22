import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { CommunityDialog } from './_components/CommunityDialog'
import { CommunitiesTable } from './_components/CommunitiesTable'
import { FREE_UNITS } from '@/lib/billing/price'
import { InviteForm } from './_components/InviteForm'
import { InvitationsTable } from './_components/InvitationsTable'

export const metadata = { title: 'Comunidades · Residrix' }

export default async function ComunidadesPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, firm_id')
    .eq('id', user.id)
    .single()

  if (!profile || profile.role !== 'admin' || !profile.firm_id) {
    return (
      <div className="px-6 py-10">
        <p className="text-ink-soft text-sm">Esta página es solo para administradores.</p>
      </div>
    )
  }

  const [{ data: communities }, { data: firm }] = await Promise.all([
    supabase
      .from('communities')
      .select('id, name, address, city, postal_code, units_count, created_at')
      .eq('firm_id', profile.firm_id)
      .order('name'),
    supabase
      .from('firms')
      .select('subscription_status, subscription_quantity')
      .eq('id', profile.firm_id)
      .single(),
  ])

  // Lo que se mide es la unidad declarada, no el número de comunidades: desde
  // que cobramos por vivienda, dar de alta un edificio más no es el límite.
  const subActive = firm?.subscription_status === 'active' || firm?.subscription_status === 'trialing'
  const declaredUnits = (communities ?? []).reduce(
    (suma, c) => suma + Math.max(0, c.units_count ?? 0),
    0,
  )
  // `subscription_quantity` guarda las unidades facturadas, que son las
  // declaradas menos el tramo gratis.
  const billedUnits = subActive ? (firm?.subscription_quantity ?? 0) + FREE_UNITS : FREE_UNITS
  const overFree = !subActive && declaredUnits > FREE_UNITS
  const outOfSync = subActive && declaredUnits > billedUnits

  const ids = (communities ?? []).map((c) => c.id)
  const [incRes, vecRes] = await Promise.all([
    ids.length
      ? supabase
          .from('incidences')
          .select('community_id, status')
          .in('community_id', ids)
      : Promise.resolve({ data: [] as { community_id: string; status: string }[] }),
    ids.length
      ? supabase
          .from('profiles')
          .select('community_id')
          .in('community_id', ids)
      : Promise.resolve({ data: [] as { community_id: string | null }[] }),
  ])

  const { data: invitations } = await supabase
    .from('invitations')
    .select('id, email, unit_number, code, used_at, expires_at, created_at, communities(name)')
    .order('created_at', { ascending: false })
    .limit(50)

  const incidencesByCommunity = new Map<string, { total: number; open: number }>()
  for (const inc of incRes.data ?? []) {
    // Desde la 025 hay incidencias de pisos en alquiler sin comunidad: no
    // cuentan para el resumen de ningún edificio.
    if (!inc.community_id) continue
    const current = incidencesByCommunity.get(inc.community_id) ?? { total: 0, open: 0 }
    current.total += 1
    if (inc.status !== 'closed' && inc.status !== 'resolved') current.open += 1
    incidencesByCommunity.set(inc.community_id, current)
  }

  const vecinosByCommunity = new Map<string, number>()
  for (const v of vecRes.data ?? []) {
    if (!v.community_id) continue
    vecinosByCommunity.set(v.community_id, (vecinosByCommunity.get(v.community_id) ?? 0) + 1)
  }

  const enriched = (communities ?? []).map((c) => ({
    ...c,
    stats: {
      incidencesTotal: incidencesByCommunity.get(c.id)?.total ?? 0,
      incidencesOpen: incidencesByCommunity.get(c.id)?.open ?? 0,
      vecinos: vecinosByCommunity.get(c.id) ?? 0,
    },
  }))

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      {(overFree || outOfSync) && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-3 mb-6 flex items-center justify-between gap-3 flex-wrap">
          <div className="text-sm text-amber-700 dark:text-amber-200">
            {overFree ? (
              <>
                Tienes {declaredUnits} unidades declaradas y el tramo gratuito llega a{' '}
                {FREE_UNITS}. Suscríbete para seguir usando Residrix con todas.
              </>
            ) : (
              <>
                Has declarado {declaredUnits} unidades y tu suscripción cubre {billedUnits}.
                Actualiza la cantidad para que la próxima factura cuadre.
              </>
            )}
          </div>
          <Link
            href="/billing"
            className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-700 dark:text-amber-200 text-sm font-medium px-3 py-1.5 rounded"
          >
            Ir a facturación →
          </Link>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <h1 className="text-2xl font-semibold text-ink">Comunidades</h1>
        <CommunityDialog firmId={profile.firm_id} mode="create" trigger="Nueva comunidad" />
      </div>
      <p className="text-sm text-ink-soft mb-8">
        Gestiona las comunidades de tu despacho. Cada comunidad tiene sus propias incidencias, comunicados y documentos.
      </p>

      <CommunitiesTable communities={enriched} firmId={profile.firm_id} />

      {/* Invitar a un vecino es algo que se hace sobre una comunidad, así que
          vive aquí. Antes era una sección propia llamada «Vecinos» que no
          enseñaba ningún vecino, solo este formulario. */}
      <section className="mt-12">
        <h2 className="text-lg font-semibold text-ink mb-1">Invitar vecinos</h2>
        <p className="text-sm text-ink-soft mb-5">
          La mayoría se vincula sola: le basta con escribir al WhatsApp con el código de su
          comunidad, o escanear su QR. Esto es para cuando prefieras mandarle el acceso por
          correo.
        </p>
        <InviteForm communities={communities ?? []} />
        <h3 className="text-sm font-semibold text-ink mt-8 mb-3">Invitaciones recientes</h3>
        <InvitationsTable invitations={invitations ?? []} />
      </section>
    </div>
  )
}
