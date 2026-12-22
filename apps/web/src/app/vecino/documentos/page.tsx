import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { FileText, FolderOpen, ExternalLink } from 'lucide-react'
import { requireResident } from '@/lib/auth/role'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { EmptyState } from '@/components/ui/EmptyState'

const CATEGORY_LABEL: Record<string, string> = {
  acta: 'Acta',
  estatutos: 'Estatutos',
  seguro: 'Seguro',
  presupuesto: 'Presupuesto',
  circular: 'Circular',
  other: 'Otros',
}

// Clases literales: Tailwind no ve nombres interpolados.
const CATEGORY_CHIP: Record<string, string> = {
  acta: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
  estatutos: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
  seguro: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  presupuesto: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  circular: 'bg-pink-500/10 text-pink-700 dark:text-pink-300',
  other: 'bg-(--glass-border) text-ink-soft',
}

export const metadata = { title: 'Documentos · Residrix' }

export default async function VecinoDocumentosPage() {
  const { communityId } = await requireResident()
  const supabase = await createSupabaseServerClient()

  // El inquilino de un piso que no está en ninguna comunidad nuestra no
  // tiene documentación de comunidad que ver.
  const { data: documents } = communityId
    ? await supabase
        .from('documents')
        .select('id,name,description,file_url,category,created_at')
        // Los documentos privados son solo del administrador.
        .eq('community_id', communityId)
        .eq('is_public', true)
        .order('created_at', { ascending: false })
    : { data: [] }

  const docs = documents ?? []

  // file_url guarda la ruta dentro del bucket, no una URL pública: hay que
  // firmarla para poder abrirla desde un enlace normal.
  const links = new Map<string, string>()
  if (docs.length > 0) {
    const { data: signed } = await supabase.storage
      .from('community-docs')
      .createSignedUrls(docs.map((doc) => doc.file_url), 60 * 60)
    signed?.forEach((entry, index) => {
      const doc = docs[index]
      if (doc && entry.signedUrl) links.set(doc.id, entry.signedUrl)
    })
  }

  return (
    <div className="p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <h1 className="text-2xl font-bold text-ink">Documentos</h1>
      </div>
      <p className="text-ink-soft text-sm mt-1 mb-8">
        Actas, estatutos y demás documentación que el administrador comparte con tu comunidad.
      </p>

      {docs.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="Sin documentos"
          description="Tu administrador todavía no ha subido documentación de la comunidad. Cuando lo haga, aparecerá aquí."
        />
      ) : (
        <ul className="space-y-3">
          {docs.map((doc) => {
            const href = links.get(doc.id)
            const chip = CATEGORY_CHIP[doc.category] ?? CATEGORY_CHIP.other
            return (
              <li
                key={doc.id}
                className="bg-surface border border-(--glass-border) rounded-xl p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-brand/10 flex items-center justify-center shrink-0">
                      <FileText size={18} strokeWidth={1.75} className="text-brand" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-ink font-medium text-sm">{doc.name}</p>
                      {doc.description && (
                        <p className="text-ink-soft text-sm mt-1">{doc.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${chip}`}>
                          {CATEGORY_LABEL[doc.category] ?? doc.category}
                        </span>
                        <span className="text-ink-faint text-xs">
                          {doc.created_at
                            ? format(new Date(doc.created_at), "d 'de' MMMM 'de' yyyy", { locale: es })
                            : 'Sin fecha'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:text-brand-soft"
                    >
                      <ExternalLink size={15} strokeWidth={1.75} />
                      Abrir documento
                    </a>
                  ) : (
                    <span className="text-ink-faint text-xs">Documento no disponible</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
