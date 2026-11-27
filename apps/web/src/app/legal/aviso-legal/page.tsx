import type { Metadata } from 'next'
import Link from 'next/link'
import { LEGAL } from '@/lib/legal'
import { Titulo, Seccion, Lista, Dato } from '../_components/prose'

export const metadata: Metadata = {
  title: 'Aviso legal | Residrix',
  description: 'Datos identificativos del titular de Residrix y condiciones de acceso al sitio.',
}

export default function AvisoLegalPage() {
  return (
    <article>
      <Titulo actualizado={LEGAL.ultimaActualizacion}>Aviso legal</Titulo>

      <Seccion titulo="1. Quién está detrás de este servicio">
        <p>
          Estos son los datos del titular de {LEGAL.sitioWeb}, que se publican
          con el mismo alcance que exige el artículo 10 de la Ley 34/2002 a los
          prestadores de servicios de la sociedad de la información:
        </p>
        <dl className="space-y-1.5 rounded-xl border border-[color:var(--glass-border)] bg-[color:var(--c-surface)] p-4">
          <Dato etiqueta="Titular" valor={LEGAL.razonSocial} />
          <Dato etiqueta="Identificación fiscal (EIN)" valor={LEGAL.ein} />
          <Dato etiqueta="Domicilio" valor={LEGAL.domicilio} />
          <Dato etiqueta="Constituida en" valor={LEGAL.jurisdiccionConstitucion} />
          <Dato etiqueta="Correo de contacto" valor={LEGAL.emailContacto} />
        </dl>
        <p>
          {LEGAL.razonSocial} es una sociedad estadounidense que dirige Residrix
          al mercado español y europeo. Por eso le resulta aplicable el
          Reglamento General de Protección de Datos, según su artículo 3.2, y
          quien use el servicio desde la Unión conserva íntegros los derechos
          que esa norma le reconoce. El detalle está en la{' '}
          <Link href="/legal/privacidad" className="text-brand hover:text-brand-soft">
            política de privacidad
          </Link>
          , incluidos los datos del representante en la Unión Europea.
        </p>
      </Seccion>

      <Seccion titulo="2. Qué es Residrix">
        <p>
          Residrix es una aplicación para administradores de fincas: permite
          registrar incidencias de una comunidad de propietarios, comunicarse
          con los vecinos, publicar comunicados y guardar documentación. Se usa
          desde el navegador y desde una aplicación móvil.
        </p>
        <p>
          El acceso al sitio es libre; el uso del servicio requiere una cuenta y
          está sujeto a las{' '}
          <Link href="/legal/terminos" className="text-brand hover:text-brand-soft">
            condiciones de uso
          </Link>
          .
        </p>
      </Seccion>

      <Seccion titulo="3. Uso del sitio">
        <p>
          Quien accede al sitio se compromete a hacerlo conforme a la ley y a no
          emplearlo para actividades ilícitas, ni para dañar, sobrecargar o
          deteriorar el servicio o impedir que otros lo usen con normalidad.
        </p>
      </Seccion>

      <Seccion titulo="4. Propiedad intelectual e industrial">
        <p>
          El código, el diseño, los textos, la marca {LEGAL.nombreComercial} y
          los demás elementos del sitio pertenecen a su titular o se usan con
          licencia. Queda reservada su reproducción, distribución o
          transformación sin autorización escrita.
        </p>
        <p>
          Los datos y documentos que cada despacho y cada comunidad suben a la
          plataforma siguen siendo suyos. Residrix solo los trata para prestar
          el servicio, en los términos de la{' '}
          <Link href="/legal/privacidad" className="text-brand hover:text-brand-soft">
            política de privacidad
          </Link>
          .
        </p>
      </Seccion>

      <Seccion titulo="5. Responsabilidad">
        <p>
          Residrix trabaja para que el servicio esté disponible y funcione
          correctamente, pero no puede garantizar que no haya interrupciones,
          errores o paradas de mantenimiento. Tampoco responde del contenido que
          publiquen los usuarios ni de las decisiones de gestión que tome un
          administrador de fincas a partir de la información de la plataforma.
        </p>
        <p>
          Las respuestas automáticas generadas con inteligencia artificial son
          una ayuda de redacción, no asesoramiento técnico ni jurídico. Siempre
          las revisa una persona antes de enviarse.
        </p>
      </Seccion>

      <Seccion titulo="6. Enlaces a otros sitios">
        <p>
          Si el sitio enlaza páginas de terceros, es únicamente para facilitar
          su consulta. Residrix no controla su contenido ni responde de él.
        </p>
      </Seccion>

      <Seccion titulo="7. Ley aplicable">
        <p>
          El acceso y uso de este sitio se rige por la legislación española,
          por ser el mercado al que se dirige el servicio.
        </p>
        <p>
          Si usas Residrix como consumidor y resides en la Unión Europea,
          conservas la protección de las normas imperativas de tu país y puedes
          demandar ante los tribunales de tu propio domicilio: nada de este
          aviso te obliga a litigar en Estados Unidos. Para el resto de casos,
          las partes se someten a los juzgados y tribunales de la ciudad de
          Madrid.
        </p>
      </Seccion>
    </article>
  )
}
