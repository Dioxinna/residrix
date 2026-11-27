import { createSupabaseServerClient } from '@/lib/supabase/server'
import { requireResident } from '@/lib/auth/role'
import { ResidentShell } from './_components/ResidentShell'

export default async function ResidentLayout({ children }: { children: React.ReactNode }) {
  const resident = await requireResident()

  const supabase = await createSupabaseServerClient()
  const { data: community } = await supabase
    .from('communities')
    .select('name')
    .eq('id', resident.communityId)
    .single()

  return (
    <ResidentShell communityName={community?.name ?? 'Tu comunidad'} email={resident.email}>
      {children}
    </ResidentShell>
  )
}
