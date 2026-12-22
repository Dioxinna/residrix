import { requireResident } from '@/lib/auth/role'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { NotificationPreferencesForm } from '@/app/(dashboard)/ajustes/_components/NotificationPreferencesForm'
import { AccountForm } from '@/app/(dashboard)/ajustes/_components/AccountForm'
import { DeleteAccountSection } from './_components/DeleteAccountSection'

export const metadata = { title: 'Ajustes · Residrix' }

export default async function VecinoAjustesPage() {
  const { userId } = await requireResident()
  const supabase = await createSupabaseServerClient()

  const { data: { user } } = await supabase.auth.getUser()
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', userId)
    .single()

  const { data: prefs } = await supabase
    .from('notification_preferences')
    .select('*')
    .eq('user_id', userId)
    .single()

  // Si todavía no existe fila, se parte de estos valores: el formulario la
  // crea con un upsert en el primer cambio.
  const initial = prefs ?? {
    user_id: userId,
    push_new_incidence: true,
    push_status_change: true,
    push_new_message: true,
    push_new_announcement: true,
    email_new_incidence: true,
    email_status_change: true,
    email_new_message: false,
    email_new_announcement: true,
    email_invite_code: true,
    updated_at: new Date().toISOString(),
  }

  return (
    <div className="p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <h1 className="text-2xl font-bold text-ink">Ajustes</h1>
      </div>
      <p className="text-ink-soft text-sm mt-1 mb-8">
        Tus datos y los avisos que quieres recibir sobre tu comunidad.
      </p>

      <div className="max-w-3xl">
        <AccountForm userId={userId} fullName={profile?.full_name ?? ''} email={user?.email ?? ''} />
        <NotificationPreferencesForm initial={initial} />
        <DeleteAccountSection />
      </div>
    </div>
  )
}
