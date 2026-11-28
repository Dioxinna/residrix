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
  razonSocial: 'Tamashii Corp',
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
 * Representante en la Unión Europea (art. 27 RGPD).
 *
 * Punto de contacto en la Unión para interesados y autoridades de control,
 * obligatorio porque el responsable está establecido fuera del EEE y dirige
 * el servicio a España.
 *
 * Deliberadamente NO se publica el DNI del representante. El artículo 27
 * pide identidad y datos de contacto, no el documento de identidad, y
 * publicarlo en una página abierta solo facilita la suplantación. El DNI va
 * en el mandato escrito de designación, que es un documento interno.
 */
export const REPRESENTANTE_UE = {
  nombre: 'Jorge Delgado Mera',
  domicilio: 'Avda. Viñagrande 25, 2C, 28925 Alcorcón, Madrid, España',
  email: 'jorge@residrix.com',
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
    ubicacion: 'Alemania — Fráncfort (eu-central-1)',
    garantia: 'Dentro del Espacio Económico Europeo: no hay transferencia internacional',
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
    nombre: 'Google (Firebase Cloud Messaging)',
    finalidad:
      'Entrega de las notificaciones push a los dispositivos Android. Recibe el identificador del dispositivo y el título y el texto del aviso.',
    ubicacion: 'Estados Unidos',
    garantia:
      'Cláusulas Contractuales Tipo de la Comisión Europea y EU-US Data Privacy Framework',
  },
  {
    nombre: 'Apple (Apple Push Notification service)',
    finalidad:
      'Entrega de las notificaciones push a los dispositivos iPhone y iPad. Recibe el identificador del dispositivo y el título y el texto del aviso.',
    ubicacion: 'Estados Unidos',
    garantia:
      'Cláusulas Contractuales Tipo de la Comisión Europea y EU-US Data Privacy Framework',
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
