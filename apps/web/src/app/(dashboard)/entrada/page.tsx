import { redirect } from 'next/navigation'
import { Inbox } from 'lucide-react'
import { createSupabaseServerClient, createSupabaseServiceClient } from '@/lib/supabase/server'
import { firmHasFeature } from '@/lib/auth/feature-gate'
import { FeatureLock } from '@/components/feature-gate/FeatureLock'
import { signIntakeMedia } from '@/lib/intake/media'
import { PendingList, type PendingRow } from './_components/PendingList'

export const metadata = { title: 'Entrada · Residrix' }

export default async function EntradaPage() {
  const allowed = await firmHasFeature('intake')
  if (!allowed) {
    return (
      <FeatureLock
        feature="intake"
        description="Recibe incidencias por WhatsApp y correo, y vincula cada remitente con su comunidad una sola vez."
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
  if (!profile?.firm_id || profile.role !== 'admin') {
    return (
      <div className="px-6 py-10">
        <p className="text-ink-soft text-sm">Solo administradores pueden ver esta página.</p>
      </div>
    )
  }

  const { data: communities } = await supabase
    .from('communities')
    .select('id, name')
    .order('name')

  // Los mensajes sin vincular no pertenecen todavía a ninguna firma, así que
  // RLS no los deja ver: se leen con rol de servicio. Es deliberado — pueden
  // venir de cualquiera, y hasta que alguien los vincule no hay dueño.
  const service = createSupabaseServiceClient()
  const { data: pendientes } = await service
    .from('intake_messages')
    .select('id, source, from_identifier, body, received_at, is_incidence, triage_reason, media_paths')
    .eq('status', 'pending')
    .order('received_at', { ascending: false })
    .limit(100)

  // Las fotos se firman aquí, con rol de servicio: un mensaje sin vincular
  // no lo ve ninguna policy, así que el cliente no podría firmarlas.
  const filas: PendingRow[] = await Promise.all(
    (pendientes ?? []).map(async (m) => ({
      ...m,
      photos: await signIntakeMedia(m.media_paths ?? [], service),
    })),
  )
  const remitentes = new Set(filas.map((f) => f.from_identifier)).size

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-9 h-9 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
          <Inbox size={18} className="text-brand" strokeWidth={1.75} />
        </div>
        <h1 className="text-2xl font-semibold text-ink">Entrada</h1>
      </div>
      <p className="text-sm text-ink-soft mb-8">
        Mensajes de teléfonos o correos que todavía no están asociados a ninguna comunidad.
        Al vincular uno se procesan de golpe todos los suyos, y a partir de ahí los siguientes
        entran solos.
        {filas.length > 0 && (
          <span className="text-brand-soft">
            {' '}· {filas.length} mensaje{filas.length === 1 ? '' : 's'} de {remitentes} remitente
            {remitentes === 1 ? '' : 's'}
          </span>
        )}
      </p>

      <PendingList rows={filas} communities={communities ?? []} />
    </div>
  )
}
