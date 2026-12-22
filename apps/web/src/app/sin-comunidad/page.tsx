import { Building2 } from 'lucide-react'
import { LogoutButton } from '@/app/(dashboard)/_components/LogoutButton'

export const metadata = { title: 'Sin comunidad · Residrix' }

export default function SinComunidadPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-[var(--radius-glass)] border border-(--glass-border) bg-surface p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/10">
          <Building2 size={26} strokeWidth={1.5} className="text-brand" />
        </div>
        <h1 className="mb-2 text-xl font-semibold text-ink">Tu cuenta aún no tiene comunidad</h1>
        <p className="mb-6 text-sm text-ink-soft">
          Tu registro quedó a medias o tu administrador todavía no te ha asignado a una comunidad.
          Pídele que te envíe una invitación nueva y vuelve a entrar.
        </p>
        <LogoutButton />
      </div>
    </div>
  )
}
