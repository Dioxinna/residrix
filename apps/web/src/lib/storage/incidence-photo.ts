import { createSupabaseServiceClient } from '@/lib/supabase/server'

export const INCIDENCE_PHOTOS_BUCKET = 'incidence-photos'

const SIGNED_URL_TTL_SECONDS = 60 * 60

/**
 * `photo_url` guarda la ruta dentro del bucket. Las incidencias creadas antes
 * guardaron ahí una URL pública de `getPublicUrl()`, que nunca llegó a
 * funcionar: el bucket es privado y el endpoint público responde
 * «Bucket not found». De esas filas se rescata la ruta.
 */
export function incidencePhotoPath(stored: string): string | null {
  if (!stored.startsWith('http')) return stored

  const marker = `/object/public/${INCIDENCE_PHOTOS_BUCKET}/`
  const at = stored.indexOf(marker)
  if (at === -1) return null
  return decodeURIComponent(stored.slice(at + marker.length).split('?')[0])
}

/**
 * Enlace temporal para mostrar la foto.
 *
 * Firma con el rol de servicio a propósito. La política de lectura del bucket
 * resuelve el permiso por el `firm_id` de quien subió la foto, y los vecinos
 * no tienen `firm_id`: solo `community_id`. Resultado: un administrador no
 * podía firmar ninguna foto de sus propios vecinos.
 *
 * Quién puede ver la foto lo decide la incidencia, que se consulta antes con
 * la sesión del usuario y bajo RLS: si esa fila no se puede leer, la pantalla
 * ya ha devuelto un 404 y aquí no se llega. Así que llamar solo con la ruta de
 * una incidencia que el usuario acaba de leer no abre nada que no pudiera ver.
 *
 * Devuelve null si no se puede firmar, para que la pantalla siga pintándose.
 */
export async function signIncidencePhoto(
  stored: string | null | undefined,
): Promise<string | null> {
  if (!stored) return null

  const path = incidencePhotoPath(stored)
  if (!path) return null

  const { data, error } = await createSupabaseServiceClient().storage
    .from(INCIDENCE_PHOTOS_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS)

  if (error) {
    console.error('[incidence-photo] no se pudo firmar la foto:', error.message)
    return null
  }
  return data?.signedUrl ?? null
}
