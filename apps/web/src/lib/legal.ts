/**
 * Datos identificativos del titular del servicio.
 *
 * El titular es una sociedad estadounidense que dirige el servicio al
 * mercado español y europeo. Eso significa que el RGPD se aplica por su
 * artículo 3.2 (oferta de servicios a interesados en la Unión) aunque la
 * empresa no esté establecida en la UE, y arrastra dos consecuencias que
 * están reflejadas abajo: el representante del artículo 27 y el hecho de
 * que el propio tratamiento ocurre fuera del Espacio Económico Europeo.
 *
 * ⚠️ Los valores marcados como PENDIENTE aparecen en rojo en las páginas
 * legales para que no se publiquen a medias.
 */
export const LEGAL = {
  razonSocial: 'Tamashii',
  /** Employer Identification Number (equivalente estadounidense al NIF) */
  ein: '39-2786500',
  domicilio: '30 N Gould St, Ste R, Sheridan, WY 82801, Estados Unidos',
  jurisdiccionConstitucion: 'Estado de Wyoming, Estados Unidos',
  nombreComercial: 'Residrix',
  sitioWeb: 'https://residrix.com',
  emailContacto: 'hola@residrix.com',
  emailPrivacidad: 'privacidad@residrix.com',
  emailSoporte: 'soporte@residrix.com',
  ultimaActualizacion: '27 de noviembre de 2026',
} as const

/**
 * Representante en la Unión Europea.
 *
 * ⚠️ OBLIGATORIO Y SIN DESIGNAR. El artículo 27 del RGPD exige que un
 * responsable sin establecimiento en la UE que ofrece servicios a personas
 * de la Unión designe por escrito un representante en uno de los Estados
 * miembros donde estén esos interesados —en este caso España— y lo publique
 * para que cualquier interesado o autoridad de control pueda dirigirse a él.
 * No designarlo es una infracción sancionable por sí misma (art. 83.4.a).
 *
 * Se contrata a un proveedor especializado; cuesta unos cientos de euros al
 * año. Hasta que exista, la política de privacidad lo dice en rojo.
 */
export const REPRESENTANTE_UE = {
  nombre: 'PENDIENTE: designar representante en la UE (art. 27 RGPD)',
  domicilio: 'PENDIENTE: domicilio del representante en España',
  email: 'PENDIENTE: correo de contacto del representante',
} as const

/**
 * Encargados del tratamiento. Todos los proveedores que procesan datos
 * personales por cuenta de Residrix, con su ubicación y su garantía de
 * transferencia internacional cuando la hay.
 */
export const SUBENCARGADOS = [
  {
    nombre: 'Supabase',
    finalidad: 'Base de datos, autenticación y almacenamiento de archivos',
    ubicacion: 'PENDIENTE: región del proyecto (panel de Supabase → Settings → General)',
    garantia: 'Cláusulas Contractuales Tipo si la región está fuera del EEE',
  },
  {
    nombre: 'Vercel',
    finalidad: 'Alojamiento de la aplicación web',
    ubicacion: 'Estados Unidos y Unión Europea',
    garantia: 'Cláusulas Contractuales Tipo de la Comisión Europea',
  },
  {
    nombre: 'Resend',
    finalidad: 'Envío de correos de aviso e invitación',
    ubicacion: 'Estados Unidos',
    garantia: 'Cláusulas Contractuales Tipo de la Comisión Europea',
  },
  {
    nombre: 'Anthropic',
    finalidad:
      'Clasificación y resumen automático del texto de las incidencias. No se usa para entrenar modelos.',
    ubicacion: 'Estados Unidos',
    garantia: 'Cláusulas Contractuales Tipo de la Comisión Europea',
  },
  {
    nombre: 'Expo',
    finalidad: 'Entrega de notificaciones push a la aplicación móvil',
    ubicacion: 'Estados Unidos',
    garantia: 'Cláusulas Contractuales Tipo de la Comisión Europea',
  },
  {
    nombre: 'Upstash',
    finalidad:
      'Control de intentos por dirección IP en registro y borrado de cuenta, para frenar abusos',
    ubicacion: 'Estados Unidos y Unión Europea',
    garantia: 'Cláusulas Contractuales Tipo de la Comisión Europea',
  },
  {
    nombre: 'Stripe',
    finalidad: 'Procesamiento de pagos de la suscripción',
    ubicacion: 'Estados Unidos y Unión Europea',
    garantia: 'Cláusulas Contractuales Tipo de la Comisión Europea',
  },
] as const
