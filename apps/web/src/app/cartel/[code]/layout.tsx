import type { Metadata } from 'next'
import './cartel.css'

export const metadata: Metadata = {
  // Un cartel con el código de una comunidad no tiene nada que hacer en un
  // buscador.
  robots: { index: false, follow: false },
}

export default function CartelLayout({ children }: { children: React.ReactNode }) {
  return <div className="cartel-fondo">{children}</div>
}
