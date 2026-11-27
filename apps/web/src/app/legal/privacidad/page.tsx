import type { Metadata } from 'next'
import Link from 'next/link'
import { LEGAL, REPRESENTANTE_UE, SUBENCARGADOS } from '@/lib/legal'
import { Titulo, Seccion, Lista, Dato } from '../_components/prose'

export const metadata: Metadata = {
  title: 'Política de privacidad | Residrix',
  description:
    'Qué datos personales trata Residrix, para qué, con qué base jurídica y cómo ejercer tus derechos.',
}

export default function PrivacidadPage() {
  return (
    <article>
      <Titulo actualizado={LEGAL.ultimaActualizacion}>Política de privacidad</Titulo>

      <Seccion titulo="1. Quién trata tus datos">
        <dl className="space-y-1.5 rounded-xl border border-[color:var(--glass-border)] bg-[color:var(--c-surface)] p-4">
          <Dato etiqueta="Responsable" valor={LEGAL.razonSocial} />
          <Dato etiqueta="Identificación fiscal (EIN)" valor={LEGAL.ein} />
          <Dato etiqueta="Domicilio" valor={LEGAL.domicilio} />
          <Dato etiqueta="Constituida en" valor={LEGAL.jurisdiccionConstitucion} />
          <Dato etiqueta="Contacto de privacidad" valor={LEGAL.emailPrivacidad} />
        </dl>
        <p>
          {LEGAL.razonSocial} está establecida en Estados Unidos y dirige el
          servicio a España y al resto de la Unión Europea. El Reglamento
          General de Protección de Datos se le aplica igualmente, por su
          artículo 3.2, y tus derechos son exactamente los mismos que si la
          empresa estuviera domiciliada aquí.
        </p>
        <p className="font-medium text-ink">Representante en la Unión Europea (art. 27 RGPD)</p>
        <p>
          Puedes dirigirte a él, en lugar de a nosotros o además de a nosotros,
          para cualquier cuestión relacionada con tus datos:
        </p>
        <dl className="space-y-1.5 rounded-xl border border-[color:var(--glass-border)] bg-[color:var(--c-surface)] p-4">
          <Dato etiqueta="Representante" valor={REPRESENTANTE_UE.nombre} />
          <Dato etiqueta="Domicilio" valor={REPRESENTANTE_UE.domicilio} />
          <Dato etiqueta="Correo" valor={REPRESENTANTE_UE.email} />
        </dl>
      </Seccion>

      <Seccion titulo="2. Dos situaciones distintas, y conviene no confundirlas">
        <p>
          <strong className="text-ink">Si eres administrador de fincas</strong> y
          contratas Residrix, nosotros somos los responsables del tratamiento de
          tus datos de cuenta y facturación. Esta política te explica cómo los
          tratamos.
        </p>
        <p>
          <strong className="text-ink">Si eres vecino o propietario</strong>, tus
          datos los ha introducido tu administrador de fincas, que es el
          responsable de ese tratamiento. Residrix actúa como encargado: tratamos
          esos datos únicamente siguiendo sus instrucciones, según el artículo 28
          del RGPD. Si quieres que se corrijan o se borren datos de tu comunidad,
          el camino más directo es tu administrador; también puedes escribirnos y
          trasladaremos la petición.
        </p>
        <p>
          Tu cuenta de acceso sí la controlas tú: puedes eliminarla en cualquier
          momento desde Ajustes, tanto en la web como en la aplicación móvil.
        </p>
      </Seccion>

      <Seccion titulo="3. Qué datos tratamos">
        <Lista>
          <li>
            <strong className="text-ink">Cuenta</strong>: nombre y apellidos,
            correo electrónico y contraseña (guardada cifrada, nunca en claro).
          </li>
          <li>
            <strong className="text-ink">Perfil en la comunidad</strong>: teléfono
            si lo facilitas, número de vivienda, comunidad a la que perteneces y
            papel que ocupas (administrador, presidente, vecino o inquilino).
          </li>
          <li>
            <strong className="text-ink">Contenido que escribes</strong>:
            incidencias, mensajes del hilo de cada incidencia, comunicados y
            documentos que subas, incluidas las fotografías que adjuntes.
          </li>
          <li>
            <strong className="text-ink">Avisos</strong>: tus preferencias de
            notificación y el identificador del dispositivo donde recibes las
            notificaciones push.
          </li>
          <li>
            <strong className="text-ink">Datos técnicos</strong>: dirección IP
            durante los intentos de registro o de borrado de cuenta, para frenar
            abusos, y registros de error del servidor.
          </li>
          <li>
            <strong className="text-ink">Facturación</strong>, solo para
            despachos: los datos de pago los trata directamente la pasarela; en
            nuestros sistemas no se guarda ningún número de tarjeta.
          </li>
        </Lista>
        <p>
          No usamos cookies de publicidad ni de analítica de terceros. Las únicas
          cookies que verás son las que mantienen tu sesión abierta, que son
          imprescindibles para que el servicio funcione y no requieren
          consentimiento.
        </p>
      </Seccion>

      <Seccion titulo="4. Para qué, y con qué base jurídica">
        <Lista>
          <li>
            <strong className="text-ink">Prestar el servicio</strong> (crear tu
            cuenta, mostrar las incidencias de tu comunidad, enviar los avisos).
            Base: la ejecución del contrato, o el contrato entre el administrador
            de fincas y su comunidad cuando eres vecino.
          </li>
          <li>
            <strong className="text-ink">Clasificar y resumir incidencias con
            inteligencia artificial</strong>, para que el administrador las
            priorice antes. Se envía el texto de la incidencia a un proveedor de
            IA, que no lo usa para entrenar sus modelos. Base: interés legítimo
            en prestar un servicio eficiente, y esta función puede desactivarse
            por despacho.
          </li>
          <li>
            <strong className="text-ink">Seguridad</strong>: limitar intentos
            repetidos y detectar abusos. Base: interés legítimo en proteger el
            servicio.
          </li>
          <li>
            <strong className="text-ink">Facturación y obligaciones
            contables</strong>. Base: cumplimiento de una obligación legal.
          </li>
        </Lista>
        <p>
          No tomamos decisiones automatizadas con efectos jurídicos sobre nadie:
          la clasificación por IA es una sugerencia que una persona revisa.
        </p>
      </Seccion>

      <Seccion titulo="5. Quién más ve tus datos">
        <p>
          Dentro de la plataforma, tus datos los ve el administrador de tu finca y
          las personas de tu comunidad en la medida en que corresponda: un
          comunicado lo ven todos los vecinos; los mensajes internos de una
          incidencia, solo el despacho.
        </p>
        <p>
          Fuera de la plataforma, trabajamos con los siguientes proveedores, que
          tratan datos por cuenta nuestra bajo contrato de encargo:
        </p>
        <div className="overflow-x-auto rounded-xl border border-[color:var(--glass-border)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[color:var(--c-surface)] text-xs uppercase tracking-wide text-ink-faint">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Proveedor</th>
                <th scope="col" className="px-4 py-3 font-medium">Para qué</th>
                <th scope="col" className="px-4 py-3 font-medium">Dónde</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--glass-border)]">
              {SUBENCARGADOS.map((s) => (
                <tr key={s.nombre}>
                  <th scope="row" className="px-4 py-3 font-medium text-ink">{s.nombre}</th>
                  <td className="px-4 py-3">{s.finalidad}</td>
                  <td className="px-4 py-3">
                    <span className={s.ubicacion.startsWith('PENDIENTE') ? 'font-medium text-red-600 dark:text-red-400' : ''}>
                      {s.ubicacion}
                    </span>
                    {s.garantia && (
                      <span className="mt-1 block text-xs text-ink-faint">{s.garantia}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Además, cederemos datos a las administraciones públicas y a los
          tribunales cuando una norma nos obligue.
        </p>
      </Seccion>

      <Seccion titulo="6. Transferencias fuera de la Unión Europea">
        <p>
          La base de datos donde vive la información de tu comunidad —perfiles,
          incidencias, mensajes, documentos y fotos— está alojada en Fráncfort,
          Alemania, dentro del Espacio Económico Europeo. Ese contenido no sale
          de Europa para almacenarse.
        </p>
        <p>
          Dicho eso, conviene no vender la moto: {LEGAL.razonSocial} es una
          sociedad estadounidense y, como responsable, accede a esos datos desde
          Estados Unidos. Varios de los proveedores de la tabla anterior están
          también allí. Ambas cosas son transferencias internacionales.
        </p>
        <p>
          Esas transferencias se amparan en las Cláusulas Contractuales Tipo
          aprobadas por la Comisión Europea, acompañadas de medidas adicionales
          como el cifrado en tránsito y en reposo y la limitación del acceso al
          personal que lo necesita. Puedes pedirnos copia de esas cláusulas
          escribiendo a {LEGAL.emailPrivacidad} o a nuestro representante en la
          Unión.
        </p>
        <p>
          Estados Unidos no cuenta con una decisión de adecuación general: solo
          la tienen las empresas adheridas al Marco de Privacidad de Datos
          UE-EE. UU. Si en algún momento nos adherimos, lo indicaremos aquí.
        </p>
      </Seccion>

      <Seccion titulo="7. Cuánto tiempo los guardamos">
        <Lista>
          <li>
            Mientras tu cuenta esté activa. Si la eliminas, borramos tu perfil y
            tus datos de acceso de inmediato.
          </li>
          <li>
            El historial de la comunidad (incidencias, mensajes, comunicados) se
            conserva porque forma parte de la gestión del edificio, pero deja de
            estar asociado a tu nombre: aparece como «Usuario eliminado».
          </li>
          <li>
            Las copias de seguridad se sobrescriben en un plazo máximo de 30 días.
          </li>
          <li>
            Las facturas y los datos contables, durante los plazos que exigen la
            normativa mercantil y fiscal.
          </li>
        </Lista>
      </Seccion>

      <Seccion titulo="8. Cómo eliminar tu cuenta">
        <p>
          Entra en <strong className="text-ink">Ajustes</strong> y pulsa{' '}
          <strong className="text-ink">Eliminar mi cuenta</strong>. Está
          disponible tanto en{' '}
          <Link href="/vecino/ajustes" className="text-brand hover:text-brand-soft">
            la versión web
          </Link>{' '}
          como en la aplicación móvil, y el borrado es inmediato y definitivo: no
          hay periodo de gracia ni forma de recuperarlo.
        </p>
        <p>
          Las cuentas de administrador de fincas no se borran solas porque
          arrastran comunidades, vecinos y una suscripción activa. Escríbenos a{' '}
          {LEGAL.emailSoporte} y lo resolvemos contigo.
        </p>
      </Seccion>

      <Seccion titulo="9. Tus derechos">
        <p>
          Puedes pedirnos acceder a tus datos, rectificarlos, suprimirlos,
          limitar u oponerte a su tratamiento y recibirlos en un formato
          portable. Escribe a {LEGAL.emailPrivacidad} indicando qué derecho
          ejerces; podremos pedirte que acredites tu identidad y te
          responderemos en el plazo de un mes.
        </p>
        <p>
          Si eres vecino y la petición afecta a los datos que gestiona tu
          administrador de fincas, se la trasladaremos, ya que es quien decide
          sobre ellos.
        </p>
        <p>
          Puedes dirigir tu solicitud indistintamente a nosotros o a nuestro
          representante en la Unión Europea, cuyos datos están en el apartado 1.
          Que la empresa esté en Estados Unidos no te obliga a reclamar allí.
        </p>
        <p>
          Si crees que no hemos atendido bien tu solicitud, puedes reclamar ante
          la Agencia Española de Protección de Datos (C/ Jorge Juan 6, 28001
          Madrid — www.aepd.es) o ante la autoridad de control de tu país de
          residencia en la Unión Europea.
        </p>
      </Seccion>

      <Seccion titulo="10. Seguridad">
        <p>
          El tráfico viaja cifrado, las contraseñas se guardan con funciones de
          derivación de clave y el acceso a los datos está restringido por
          comunidad y por papel mediante reglas aplicadas en la propia base de
          datos. Aun así, ningún sistema es infalible: si ocurriera una brecha
          que suponga un riesgo para tus derechos, te avisaríamos a ti y a la
          Agencia en los plazos que marca el RGPD.
        </p>
      </Seccion>

      <Seccion titulo="11. Menores">
        <p>
          El servicio está pensado para personas mayores de edad que participan
          en la gestión de una comunidad de propietarios. No recogemos datos de
          menores de 14 años de forma consciente.
        </p>
      </Seccion>

      <Seccion titulo="12. Cambios">
        <p>
          Si modificamos esta política publicaremos aquí la versión nueva con su
          fecha. Cuando el cambio sea relevante, además te avisaremos por correo
          o dentro de la aplicación.
        </p>
      </Seccion>
    </article>
  )
}
