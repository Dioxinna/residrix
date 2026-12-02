'use client'

import Link from 'next/link'
import { ArrowLeft, Printer } from 'lucide-react'

/**
 * La barra que no se imprime. «Guardar en PDF» es una opción del propio
 * diálogo de impresión en los tres navegadores, así que no hay un botón
 * aparte: habría que generar el PDF en el servidor para hacer exactamente
 * lo que el navegador ya hace mejor.
 */
export function PosterActions() {
  return (
    <div className="cartel-barra">
      <Link href="/dashboard" className="cartel-volver">
        <ArrowLeft size={15} strokeWidth={2} />
        Volver
      </Link>
      <button type="button" onClick={() => window.print()} className="cartel-imprimir">
        <Printer size={15} strokeWidth={2} />
        Imprimir o guardar en PDF
      </button>
    </div>
  )
}
