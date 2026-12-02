import { createSupabaseServerClient } from '@/lib/supabase/server'
import { requireResident } from '@/lib/auth/role'
import { ResidentShell } from './_components/ResidentShell'

export default async function ResidentLayout({ children }: { children: React.ReactNode }) {
  const resident = await requireResident()

  const supabase = await createSupabaseServerClient()
  const { data: community } = resident.communityId
    ? await supabase.from('communities').select('name').eq('id', resident.communityId).single()
    : { data: null }

  // Un inquilino de un piso suelto no tiene comunidad: la cabecera le
  // nombra su vivienda, que es lo que él reconoce.
  const titulo =
    community?.name ??
    (resident.tenancy
      ? [resident.tenancy.unitNumber, resident.tenancy.address].filter(Boolean).join(' · ')
      : 'Tu comunidad')

  return (
    <ResidentShell communityName={titulo} email={resident.email}>
      {children}
    </ResidentShell>
  )
}
