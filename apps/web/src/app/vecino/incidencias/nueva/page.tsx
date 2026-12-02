import { requireResident } from '@/lib/auth/role'
import { NewIncidenceForm } from './_components/NewIncidenceForm'

export const metadata = {
  title: 'Nueva incidencia',
}

export default async function NuevaIncidenciaPage() {
  const { userId, communityId, tenancy } = await requireResident()

  return (
    <div className="p-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Nueva incidencia</h1>
        <p className="text-sm text-ink-soft mt-1">
          Cuéntanos qué ocurre y el administrador la revisará lo antes posible.
          {!communityId && tenancy && (
            <> Se registrará como incidencia de tu vivienda, {tenancy.unitNumber}.</>
          )}
        </p>
      </header>

      <NewIncidenceForm userId={userId} communityId={communityId} tenancy={tenancy} />
    </div>
  )
}
