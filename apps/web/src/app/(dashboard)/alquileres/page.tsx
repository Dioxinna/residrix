import { redirect } from 'next/navigation'
import { firmHasFeature } from '@/lib/auth/feature-gate'
import { FeatureLock } from '@/components/feature-gate/FeatureLock'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { formatCents, hasExpired } from '@/lib/rentals'
import { JoinCodesCard } from '@/components/intake/JoinCodesCard'
import { LeasesTable, type LeaseRow } from './_components/LeasesTable'
import { PropertiesTable, type PropertyRow } from './_components/PropertiesTable'
import { LeaseDialog } from './_components/LeaseDialog'
import { PropertyDialog } from './_components/PropertyDialog'

export const metadata = { title: 'Alquileres · Residrix' }

export default async function AlquileresPage() {
  const allowed = await firmHasFeature('rentals')
  if (!allowed) {
    return (
      <FeatureLock
        feature="rentals"
        description="Gestiona los arrendamientos de los propietarios de tus comunidades: viviendas, contratos e inquilinos, con las incidencias del piso en el mismo sitio que las del edificio."
      />
    )
  }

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

  // RLS limita las tres consultas a la firma del usuario.
  const [communitiesResult, propertiesResult, ownersResult, leasesResult] = await Promise.all([
    supabase.from('communities').select('id, name').order('name'),
    supabase
      .from('properties')
      .select('id, unit_number, kind, join_code, address, city, postal_code, community_id, communities(name), owners(id, full_name)')
      .order('unit_number'),
    supabase.from('owners').select('id, full_name, phone, email').order('full_name'),
    supabase
      .from('leases')
      .select(
        'id, tenant_name, tenant_phone, tenant_email, starts_on, ends_on, rent_cents, deposit_cents, status, property_id, properties(unit_number, address, communities(name))',
      )
      .order('starts_on', { ascending: false }),
  ])

  const communities = communitiesResult.data ?? []
  const owners = ownersResult.data ?? []

  const properties: PropertyRow[] = (propertiesResult.data ?? []).map((p) => ({
    id: p.id,
    unit_number: p.unit_number,
    kind: p.kind,
    address: p.address,
    city: p.city,
    postal_code: p.postal_code,
    community_id: p.community_id,
    community_name: (p.communities as { name: string } | null)?.name ?? null,
    owner_id: (p.owners as { id: string } | null)?.id ?? null,
    owner_name: (p.owners as { full_name: string } | null)?.full_name ?? null,
  }))

  const leases: LeaseRow[] = (leasesResult.data ?? []).map((l) => {
    const prop = l.properties as
      | { unit_number: string; address: string | null; communities: { name: string } | null }
      | null
    return {
      id: l.id,
      tenant_name: l.tenant_name,
      tenant_phone: l.tenant_phone,
      tenant_email: l.tenant_email,
      starts_on: l.starts_on,
      ends_on: l.ends_on,
      rent_cents: l.rent_cents,
      deposit_cents: l.deposit_cents,
      status: l.status,
      property_id: l.property_id,
      unit_number: prop?.unit_number ?? '—',
      community_name: prop?.communities?.name ?? prop?.address ?? 'Fuera de tus comunidades',
      expired: hasExpired(l),
    }
  })

  const vigentes = leases.filter((l) => l.status === 'active')
  const rentaMensual = vigentes.reduce((suma, l) => suma + (l.rent_cents ?? 0), 0)
  const vencidos = leases.filter((l) => l.expired).length

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <h1 className="text-2xl font-semibold text-ink">Alquileres</h1>
        <div className="flex items-center gap-2">
          <PropertyDialog
            communities={communities}
            owners={owners}
            firmId={profile.firm_id}
            mode="create"
            defaultKind="rental"
            trigger="Nueva vivienda"
          />
          <LeaseDialog
            properties={properties}
            firmId={profile.firm_id}
            mode="create"
            trigger="Nuevo contrato"
          />
        </div>
      </div>
      <p className="text-sm text-ink-soft mb-6">
        Los arrendamientos que gestionas para los propietarios de tus comunidades. Las
        incidencias de un piso alquilado se tratan aquí mismo, marcadas como de alquiler
        para saber a quién se le factura la reparación.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
        <Stat label="Contratos vigentes" value={String(vigentes.length)} />
        <Stat label="Renta mensual" value={formatCents(rentaMensual)} />
        <Stat
          label="Vencidos sin cerrar"
          value={String(vencidos)}
          alert={vencidos > 0}
        />
      </div>

      <h2 className="text-ink font-semibold text-sm mb-3">Contratos</h2>
      <LeasesTable leases={leases} properties={properties} firmId={profile.firm_id} />

      <h2 className="text-ink font-semibold text-sm mt-10 mb-1">Alta del inquilino por WhatsApp</h2>
      <p className="text-ink-faint text-xs mb-3">
        Un código por vivienda, para el contrato o la carpeta de bienvenida. A diferencia
        del de comunidad, este ata el aviso a este piso concreto: la incidencia nace ya
        como de alquiler, con su contrato, sin preguntar nada. Es además el único que
        tienen los pisos que están fuera de tus comunidades.
      </p>
      <JoinCodesCard
        communities={(propertiesResult.data ?? [])
          .filter((p) => p.kind === 'rental')
          .map((p) => ({
            id: p.id,
            name: `${p.unit_number} · ${(p.communities as { name: string } | null)?.name ?? p.address ?? 'Fuera de tus comunidades'}`,
            join_code: p.join_code,
          }))}
      />

      <h2 className="text-ink font-semibold text-sm mt-10 mb-1">Viviendas en alquiler</h2>
      <p className="text-ink-faint text-xs mb-3">
        Pisos que gestionas para su propietario. Pueden estar en una comunidad tuya o en
        un edificio que lleve otro administrador.
      </p>
      <PropertiesTable
        properties={properties}
        communities={communities}
        owners={owners}
        firmId={profile.firm_id}
        kind="rental"
        emptyTitle="Ningún piso en alquiler todavía."
        emptyHint="Dalo de alta y después crea su contrato."
      />

      <h2 className="text-ink font-semibold text-sm mt-10 mb-1">Pisos de tus comunidades</h2>
      <p className="text-ink-faint text-xs mb-3">
        Las viviendas de los edificios que administras. Aparecen solas a partir de los
        vecinos dados de alta, y aquí se les asigna propietario.
      </p>
      <PropertiesTable
        properties={properties}
        communities={communities}
        owners={owners}
        firmId={profile.firm_id}
        kind="community"
        emptyTitle="Ninguna vivienda de comunidad."
        emptyHint="Al dar de alta vecinos con su piso, aparecen aquí solas."
      />
    </div>
  )
}

function Stat({ label, value, alert }: { label: string; value: string; alert?: boolean }) {
  return (
    <div className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl px-5 py-4">
      <p className="text-ink-faint text-xs mb-1">{label}</p>
      <p
        className={`text-xl font-semibold tabular-nums ${
          alert ? 'text-amber-600 dark:text-amber-400' : 'text-ink'
        }`}
      >
        {value}
      </p>
    </div>
  )
}
