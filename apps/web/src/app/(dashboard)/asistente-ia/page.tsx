import { redirect } from 'next/navigation'

/**
 * El asistente dejó de ser una sección: era una vista de las mismas
 * incidencias abiertas. La ruta se queda para que no se rompan los enlaces
 * guardados de quien la tuviera a mano.
 */
export const metadata = { title: 'Asistente IA · Residrix' }

export default function AsistenteIaPage() {
  redirect('/incidencias?vista=ia')
}
