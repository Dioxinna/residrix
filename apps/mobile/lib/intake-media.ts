import { supabase } from '@/lib/supabase'

export const INTAKE_MEDIA_BUCKET = 'intake-media'
const SIGNED_URL_TTL_SECONDS = 60 * 60

/**
 * Fotos que llegaron por WhatsApp. Van en otro bucket que las de la app,
 * porque la policy de incidence-photos exige un UUID de usuario en el
 * primer tramo de la ruta y quien escribe desde fuera no tiene cuenta.
 *
 * La policy de lectura se resuelve contra la incidencia, así que el vecino
 * ve aquí las fotos que él mismo mandó.
 */
export async function signIntakeMedia(
  paths: string[] | null | undefined,
): Promise<string[]> {
  const rutas = (paths ?? []).filter((p) => typeof p === 'string' && p.length > 0)
  if (rutas.length === 0) return []

  const { data, error } = await supabase.storage
    .from(INTAKE_MEDIA_BUCKET)
    .createSignedUrls(rutas, SIGNED_URL_TTL_SECONDS)

  if (error) {
    console.warn('[intake-media] no se pudieron firmar las fotos:', error.message)
    return []
  }

  return (data ?? [])
    .map((entry) => entry.signedUrl)
    .filter((url): url is string => typeof url === 'string' && url.length > 0)
}
