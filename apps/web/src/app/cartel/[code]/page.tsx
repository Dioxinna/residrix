import QRCode from 'qrcode'
import { notFound, redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { WHATSAPP_DISPLAY, whatsappJoinLink } from '@/lib/whatsapp/public'
import { PosterActions } from './PosterActions'

export const metadata = { title: 'Cartel para el portal · Residrix' }

/**
 * El cartel que se cuelga en el portal, ya compuesto en A4.
 *
 * Vive fuera del panel a propósito: con la barra lateral alrededor no hay
 * manera de imprimirlo limpio. Y se mide en milímetros, no en rem, porque
 * el destino es papel: un `mm` en CSS es un milímetro de verdad al
 * imprimir, y así el QR sale del tamaño que se decidió aquí y no del que
 * decida el navegador.
 */
export default async function CartelPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params
  const code = raw.toUpperCase()

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // RLS ya limita las dos tablas a las del despacho de quien mira, así que
  // no hace falta comprobar la firma otra vez: si no es suyo, no sale.
  const { data: comunidad } = await supabase
    .from('communities')
    .select('name, address, city, join_code')
    .eq('join_code', code)
    .maybeSingle()

  const { data: piso } = comunidad
    ? { data: null }
    : await supabase
        .from('properties')
        .select('unit_number, address, city, join_code')
        .eq('join_code', code)
        .maybeSingle()

  if (!comunidad && !piso) notFound()

  const titulo = comunidad?.name ?? `Vivienda ${piso!.unit_number}`
  const direccion = [comunidad?.address ?? piso!.address, comunidad?.city ?? piso!.city]
    .filter(Boolean)
    .join(' · ')

  const enlace = whatsappJoinLink(code)
  const qr = await QRCode.toString(enlace, {
    type: 'svg',
    margin: 0,
    // Nivel alto: un cartel en un portal acaba con un roce, una chincheta
    // en una esquina o una fotocopia de una fotocopia.
    errorCorrectionLevel: 'H',
  })

  return (
    <>
      <PosterActions />

      <main className="cartel">
        <header className="cartel-cab">
          <p className="cartel-eyebrow">Avisa de una incidencia</p>
          <h1 className="cartel-titulo">{titulo}</h1>
          {direccion && <p className="cartel-dir">{direccion}</p>}
        </header>

        <div
          className="cartel-qr"
          // El SVG lo genera qrcode a partir de nuestro propio enlace: no hay
          // nada de fuera en esta cadena.
          dangerouslySetInnerHTML={{ __html: qr }}
        />

        <p className="cartel-escanea">Escanea con la cámara del móvil</p>

        <ol className="cartel-pasos">
          <li>
            <span className="cartel-num">1</span>
            Apunta con la cámara. Se abre WhatsApp con el mensaje ya escrito.
          </li>
          <li>
            <span className="cartel-num">2</span>
            Dale a enviar. Tu teléfono queda asociado a esta dirección.
          </li>
          <li>
            <span className="cartel-num">3</span>
            Cuenta la avería como se la contarías a un vecino. Puedes mandar
            fotos o un audio.
          </li>
        </ol>

        <section className="cartel-manual">
          <p className="cartel-manual-t">¿Sin cámara que lea códigos?</p>
          <p className="cartel-manual-b">
            Escribe por WhatsApp al <strong>{WHATSAPP_DISPLAY}</strong> con el código
          </p>
          <p className="cartel-codigo">{code}</p>
        </section>

        <footer className="cartel-pie">
          Las incidencias de esta dirección se gestionan con Residrix. Recibirás un
          número de aviso y te avisaremos de cada novedad por aquí mismo.
        </footer>
      </main>
    </>
  )
}
