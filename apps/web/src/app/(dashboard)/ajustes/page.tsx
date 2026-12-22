import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getCurrentFirmTier } from '@/lib/auth/feature-gate'
import { tierIncludes } from '@/lib/features'
import { NotificationPreferencesForm } from './_components/NotificationPreferencesForm'
import { AccountForm } from './_components/AccountForm'
import { FirmForm } from './_components/FirmForm'
import { AIAssistantToggle } from './_components/AIAssistantToggle'
import { AutoDispatchToggle } from './_components/AutoDispatchToggle'

export const metadata = { title: 'Ajustes · Residrix' }

export default async function AjustesPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, firm_id, full_name')
    .eq('id', user.id)
    .single()

  const tierState = await getCurrentFirmTier()
  const showAIToggle =
    profile?.role === 'admin' &&
    tierState !== null &&
    tierIncludes(tierState.tier, 'ai_assistant')

  // El aviso automático al proveedor vive con los proveedores, que es un
  // escalón distinto del asistente: un despacho puede tener directorio y no
  // querer IA, y al revés.
  const showDispatchToggle =
    profile?.role === 'admin' && tierState !== null && tierIncludes(tierState.tier, 'providers')

  // Los datos del despacho los edita el administrador, así que la fila hace
  // falta aunque no se enseñe ningún interruptor.
  const esAdmin = profile?.role === 'admin'
  let aiEnabled = true
  let autoDispatch = false
  let firm: { name: string; phone: string | null; email: string } | null = null
  if (profile?.firm_id) {
    const { data } = await supabase
      .from('firms')
      .select('name, phone, email, ai_assistant_enabled, auto_dispatch_critical')
      .eq('id', profile.firm_id)
      .single()
    aiEnabled = data?.ai_assistant_enabled ?? true
    autoDispatch = data?.auto_dispatch_critical ?? false
    firm = data ? { name: data.name, phone: data.phone, email: data.email } : null
  }

  // Cuántos predeterminados hay, para poder decir que el interruptor está
  // encendido y no tiene a quién avisar.
  let defaultsCount = 0
  if (showDispatchToggle && profile?.firm_id) {
    const { count } = await supabase
      .from('providers')
      .select('id', { count: 'exact', head: true })
      .eq('firm_id', profile.firm_id)
      .eq('is_default', true)
    defaultsCount = count ?? 0
  }

  const { data: prefs } = await supabase
    .from('notification_preferences')
    .select('*')
    .eq('user_id', user.id)
    .single()

  const initial = prefs ?? {
    user_id: user.id,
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
    <div className="max-w-3xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-semibold text-ink mb-1">Ajustes</h1>
      <p className="text-sm text-ink-soft mb-8">Configura tu cuenta y las notificaciones.</p>
      <AccountForm userId={user.id} fullName={profile?.full_name ?? ''} email={user.email ?? ''} />
      {esAdmin && firm && profile?.firm_id && (
        <FirmForm
          firmId={profile.firm_id}
          name={firm.name}
          phone={firm.phone}
          email={firm.email}
        />
      )}
      {showAIToggle && <AIAssistantToggle initialEnabled={aiEnabled} />}
      {showDispatchToggle && (
        <AutoDispatchToggle
          initialEnabled={autoDispatch}
          aiEnabled={aiEnabled}
          defaultsCount={defaultsCount}
        />
      )}
      <NotificationPreferencesForm initial={initial} />
    </div>
  )
}
