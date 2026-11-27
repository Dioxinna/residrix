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
          En cumplimiento del artículo 10 de la Ley 34/2002 de Servicios de la
          Sociedad de la Información y de Comercio Electrónico, estos son los
          datos del titular de {LEGAL.sitioWeb}:
        </p>
        <dl className="space-y-1.5 rounded-xl border border-[color:var(--glass-border)] bg-[color:var(--c-surface)] p-4">
          <Dato etiqueta="Titular" valor={LEGAL.razonSocial} />
          <Dato etiqueta="NIF" valor={LEGAL.nif} />
          <Dato etiqueta="Domicilio" valor={LEGAL.domicilio} />
          <Dato etiqueta="Registro" valor={LEGAL.registro} />
          <Dato etiqueta="Correo de contacto" valor={LEGAL.emailContacto} />
        </dl>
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
          Esta relación se rige por la legislación española. Para cualquier
          controversia, las partes se someten a los juzgados y tribunales del
          domicilio del titular, salvo que una norma imperativa disponga otro
          fuero, como ocurre con los consumidores.
        </p>
      </Seccion>
    </article>
  )
}
