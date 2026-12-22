import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { CreateAnnouncementDialog } from './_components/CreateAnnouncementDialog'
import { AnnouncementsList } from './_components/AnnouncementsList'
import { summarize, type DeliverySummary } from '@/lib/whatsapp/summary'

interface PageProps {
  searchParams: Promise<{ community?: string }>
}

export const metadata = { title: 'Comunicados · Residrix' }

export default async function ComunicadosPage({ searchParams }: PageProps) {
  const filters = await searchParams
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

  const { data: communities } = await supabase
    .from('communities')
    .select('id, name')
    .eq('firm_id', profile.firm_id)
    .order('name')

  let query = supabase
    .from('announcements')
    .select('id, title, body, severity, created_at, community_id, communities(name), profiles!author_id(full_name)')
    .order('created_at', { ascending: false })
    .limit(100)

  if (filters.community) query = query.eq('community_id', filters.community)

  const { data: announcements } = await query

  // Qué fue de cada comunicado por WhatsApp. En una consulta aparte porque
  // son varias filas por comunicado —una por teléfono— y lo que interesa en
  // la lista es la cuenta, no el detalle.
  const entrega: Record<string, DeliverySummary> = {}
  const ids = (announcements ?? []).map((a) => a.id)
  if (ids.length > 0) {
    const { data: envios } = await supabase
      .from('whatsapp_sends')
      .select('announcement_id, status, error_code')
      .in('announcement_id', ids)

    const porComunicado = new Map<string, { status: string; error_code: number | null }[]>()
    for (const e of envios ?? []) {
      if (!e.announcement_id) continue
      const lista = porComunicado.get(e.announcement_id) ?? []
      lista.push({ status: e.status, error_code: e.error_code })
      porComunicado.set(e.announcement_id, lista)
    }
    for (const [id, filas] of porComunicado) entrega[id] = summarize(filas)
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <h1 className="text-2xl font-semibold text-ink">Comunicados</h1>
        <CreateAnnouncementDialog communities={communities ?? []} authorId={user.id} />
      </div>
      <p className="text-sm text-ink-soft mb-8">
        Avisos para toda la comunidad. Llegan por correo a los vecinos que tienen cuenta y han dejado activado el aviso en sus ajustes.
      </p>

      <form className="flex flex-wrap gap-2 mb-4">
        <select
          name="community"
          defaultValue={filters.community ?? ''}
          className="bg-surface border border-(--glass-border) rounded px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-violet-500"
        >
          <option value="">Todas las comunidades</option>
          {(communities ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <button
          type="submit"
          className="bg-surface border border-(--glass-border) hover:bg-(--glass-border) text-ink text-sm px-4 py-2 rounded"
        >
          Filtrar
        </button>
      </form>

      <AnnouncementsList announcements={announcements ?? []} entrega={entrega} />
    </div>
  )
}
