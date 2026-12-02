/**
 * El número de incidencias tal y como se le enseña a la gente. No es un
 * secreto —va impreso en el portal— pero tenerlo en un solo sitio evita
 * que el cartel diga uno y el enlace otro.
 *
 * Sin `NEXT_PUBLIC_` no llegaría al cliente, y el QR se genera en el
 * servidor pero el texto para copiar se arma en el navegador.
 */
export const WHATSAPP_DISPLAY = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '+34 711 22 67 37'

/** Solo dígitos, que es lo que admite wa.me. */
export function whatsappDigits(): string {
  return WHATSAPP_DISPLAY.replace(/\D/g, '')
}

/**
 * Enlace que abre WhatsApp con el mensaje ya escrito. Al escanear el QR el
 * vecino solo tiene que darle a enviar: ni teclea el código ni se
 * equivoca copiándolo.
 */
export function whatsappJoinLink(joinCode: string): string {
  const texto = encodeURIComponent(joinCode)
  return `https://wa.me/${whatsappDigits()}?text=${texto}`
}

/** El texto del cartel, para copiar de una vez. */
export function joinInstructions(communityName: string, joinCode: string): string {
  return (
    `${communityName}\n\n` +
    `Para avisar de una incidencia, escribe por WhatsApp al ${WHATSAPP_DISPLAY} ` +
    `con el código ${joinCode}.\n` +
    `También puedes escanear el QR: ${whatsappJoinLink(joinCode)}`
  )
}
