import type { Metadata } from 'next'
import Link from 'next/link'
import { LEGAL } from '@/lib/legal'
import { Titulo, Seccion, Lista } from '../_components/prose'

export const metadata: Metadata = {
  title: 'Condiciones de uso | Residrix',
  description: 'Condiciones que regulan el uso de Residrix por despachos y por vecinos.',
}

export default function TerminosPage() {
  return (
    <article>
      <Titulo actualizado={LEGAL.ultimaActualizacion}>Condiciones de uso</Titulo>

      <Seccion titulo="1. Objeto">
        <p>
          Estas condiciones regulan el acceso y el uso de Residrix, el servicio
          de gestión de comunidades de propietarios que presta{' '}
          {LEGAL.razonSocial}, sociedad constituida en{' '}
          {LEGAL.jurisdiccionConstitucion} y con domicilio en {LEGAL.domicilio}.
          Al crear una cuenta las aceptas; si no estás de acuerdo con alguna, no
          uses el servicio.
        </p>
      </Seccion>

      <Seccion titulo="2. Quién puede usarlo">
        <Lista>
          <li>
            <strong className="text-ink">Despachos de administración de
            fincas</strong>, que contratan el servicio, dan de alta sus
            comunidades e invitan a los vecinos.
          </li>
          <li>
            <strong className="text-ink">Vecinos, propietarios e
            inquilinos</strong>, que entran con el código de invitación que les
            envía su administrador y acceden solo a su comunidad.
          </li>
        </Lista>
        <p>
          Hay que ser mayor de edad y dar datos veraces. Cada cuenta es personal:
          tú respondes de lo que ocurra con tus credenciales, así que avísanos si
          sospechas que alguien las conoce.
        </p>
      </Seccion>

      <Seccion titulo="3. Planes y pagos">
        <p>
          El servicio se contrata por suscripción, con los precios y límites
          publicados en el sitio en el momento de la contratación. La
          suscripción se renueva por periodos iguales salvo que la canceles
          antes del siguiente cobro, y puedes hacerlo desde el panel de
          facturación.
        </p>
        <p>
          Los precios publicados son finales: es lo que se cobra, sin impuestos
          añadidos sobre esa cifra. Si cambiamos las tarifas, te avisaremos con
          antelación suficiente y el cambio se aplicará a partir de la
          renovación siguiente.
        </p>
        <p>
          Para los vecinos el uso es gratuito: el servicio lo paga el despacho
          que gestiona su comunidad.
        </p>
      </Seccion>

      <Seccion titulo="4. Uso aceptable">
        <p>Al usar Residrix te comprometes a no:</p>
        <Lista>
          <li>
            subir contenido ilícito, difamatorio o que vulnere derechos de
            terceros, ni datos personales de personas ajenas a la comunidad;
          </li>
          <li>
            intentar acceder a comunidades, cuentas o datos que no te
            correspondan;
          </li>
          <li>
            analizar, descompilar o sobrecargar el servicio, ni automatizar su
            uso de forma que lo degrade;
          </li>
          <li>revender o ceder el acceso a terceros sin autorización.</li>
        </Lista>
        <p>
          Si se incumple de forma grave podemos suspender la cuenta, avisando
          siempre que sea posible antes de hacerlo.
        </p>
      </Seccion>

      <Seccion titulo="5. De quién es el contenido">
        <p>
          Lo que subes sigue siendo tuyo, o de la comunidad según corresponda.
          Nos concedes únicamente el permiso técnico necesario para almacenarlo,
          mostrarlo a quien deba verlo y hacer copias de seguridad, es decir,
          para prestarte el servicio.
        </p>
        <p>
          Sobre el tratamiento de datos personales manda la{' '}
          <Link href="/legal/privacidad" className="text-brand hover:text-brand-soft">
            política de privacidad
          </Link>
          . Cuando un despacho sube datos de los vecinos de una comunidad, actúa
          como responsable y Residrix como encargado del tratamiento.
        </p>
      </Seccion>

      <Seccion titulo="6. Funciones con inteligencia artificial">
        <p>
          Residrix clasifica y resume automáticamente el texto de las
          incidencias, y puede proponer una respuesta. Son sugerencias: las
          revisa y aprueba una persona del despacho antes de que lleguen al
          vecino. No sustituyen el criterio profesional de nadie ni constituyen
          asesoramiento técnico o jurídico.
        </p>
      </Seccion>

      <Seccion titulo="7. Disponibilidad">
        <p>
          Trabajamos para mantener el servicio disponible, pero puede haber
          paradas por mantenimiento, incidencias de nuestros proveedores o
          causas de fuerza mayor. Avisaremos de las paradas programadas con la
          antelación que podamos.
        </p>
      </Seccion>

      <Seccion titulo="8. Responsabilidad">
        <p>
          Residrix responde de los daños directos que cause por incumplir estas
          condiciones, con el límite del importe pagado en los doce meses
          anteriores al hecho. No respondemos del lucro cesante ni de los daños
          indirectos, ni de las decisiones de gestión que tome un administrador
          de fincas a partir de la información de la plataforma.
        </p>
        <p>
          Nada de lo anterior limita la responsabilidad que la ley no permite
          excluir, incluidos los derechos que correspondan a quien actúe como
          consumidor.
        </p>
      </Seccion>

      <Seccion titulo="9. Baja y cierre de cuenta">
        <p>
          Puedes darte de baja cuando quieras. Los vecinos eliminan su cuenta
          desde Ajustes; los despachos cancelan la suscripción desde el panel de
          facturación y pueden pedirnos la exportación de sus datos antes del
          cierre.
        </p>
        <p>
          Al cerrarse una cuenta se borran los datos personales asociados en los
          plazos que detalla la política de privacidad.
        </p>
      </Seccion>

      <Seccion titulo="10. Cambios en las condiciones">
        <p>
          Podemos modificar estas condiciones para adaptarlas a cambios legales
          o del servicio. Publicaremos la versión nueva aquí y, si el cambio es
          relevante, te avisaremos con antelación razonable. Seguir usando el
          servicio después equivale a aceptarlas.
        </p>
      </Seccion>

      <Seccion titulo="11. Ley aplicable y resolución de conflictos">
        <p>
          Aunque {LEGAL.razonSocial} esté constituida en Estados Unidos, el
          servicio se dirige a España y al resto de la Unión Europea, y estas
          condiciones se rigen por la legislación española.
        </p>
        <p>
          Si contratas como profesional, las partes se someten a los juzgados y
          tribunales de la ciudad de Madrid. Si lo haces como consumidor
          residente en la Unión Europea, conservas la protección de las normas
          imperativas de tu país y puedes demandar ante los tribunales de tu
          propio domicilio; también puedes acudir a la plataforma europea de
          resolución de litigios en línea. En ningún caso estas condiciones te
          obligan a litigar fuera de la Unión.
        </p>
        <p>Para cualquier duda: {LEGAL.emailContacto}.</p>
      </Seccion>
    </article>
  )
}
