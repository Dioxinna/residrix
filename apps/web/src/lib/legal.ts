/**
 * Datos identificativos del titular del servicio.
 *
 * ⚠️ RELLENAR ANTES DE PUBLICAR. La LSSI-CE (art. 10) obliga a mostrar la
 * identidad real, el NIF y un domicilio de contacto, y el RGPD exige
 * identificar al responsable del tratamiento. Los valores marcados como
 * PENDIENTE aparecen literalmente en las páginas legales para que no se
 * publiquen por descuido.
 */
export const LEGAL = {
  /** Denominación social completa, p. ej. "Residrix S.L." */
  razonSocial: 'PENDIENTE: razón social',
  /** CIF/NIF */
  nif: 'PENDIENTE: NIF',
  /** Domicilio social completo */
  domicilio: 'PENDIENTE: domicilio social',
  /** Datos registrales, si es sociedad mercantil */
  registro: 'PENDIENTE: datos registrales',
  nombreComercial: 'Residrix',
  sitioWeb: 'https://residrix.com',
  emailContacto: 'hola@residrix.com',
  emailPrivacidad: 'privacidad@residrix.com',
  emailSoporte: 'soporte@residrix.com',
  /** Última revisión de los textos legales */
  ultimaActualizacion: '27 de noviembre de 2026',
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
    ubicacion: 'PENDIENTE: confirmar región del proyecto en el panel de Supabase',
    garantia: 'Cláusulas Contractuales Tipo si la región está fuera de la UE',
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
