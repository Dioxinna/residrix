import { createSupabaseServiceClient } from '@/lib/supabase/server'

export const INCIDENCE_PHOTOS_BUCKET = 'incidence-photos'

const SIGNED_URL_TTL_SECONDS = 60 * 60

/**
 * Las rutas se guardan en `photo_urls`. La columna vieja `photo_url` tenía una
 * sola, y en las incidencias más antiguas una URL pública de `getPublicUrl()`
 * que nunca llegó a funcionar: el bucket es privado y el endpoint público
 * responde «Bucket not found». De esas filas se rescata la ruta.
 */
export function incidencePhotoPath(stored: string): string | null {
  if (!stored.startsWith('http')) return stored

  const marker = `/object/public/${INCIDENCE_PHOTOS_BUCKET}/`
  const at = stored.indexOf(marker)
  if (at === -1) return null
  return decodeURIComponent(stored.slice(at + marker.length).split('?')[0])
}

/**
 * Junta la foto de la columna vieja con las de la nueva, en ese orden y sin
 * repetir: una incidencia creada antes del cambio solo tiene la primera, y una
 * de ahora solo las segundas.
 */
export function incidencePhotoPaths(
  photoUrl: string | null | undefined,
  photoUrls: string[] | null | undefined,
): string[] {
  const todas = [photoUrl, ...(photoUrls ?? [])]
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .map(incidencePhotoPath)
    .filter((v): v is string => v !== null)

  return [...new Set(todas)]
}

/**
 * Enlaces temporales para mostrar las fotos, en el mismo orden que las rutas.
 * Las que no se puedan firmar se caen de la lista: mejor la pantalla con las
 * demás que un hueco roto.
 *
 * Firma con el rol de servicio a propósito. La política de lectura del bucket
 * resuelve el permiso por el `firm_id` de quien subió la foto, y los vecinos
 * no tienen `firm_id`: solo `community_id`. Resultado: un administrador no
 * podía firmar ninguna foto de sus propios vecinos.
 *
 * Quién puede ver las fotos lo decide la incidencia, que se consulta antes con
 * la sesión del usuario y bajo RLS: si esa fila no se puede leer, la pantalla
 * ya ha devuelto un 404 y aquí no se llega.
 */
export async function signIncidencePhotos(
  photoUrl: string | null | undefined,
  photoUrls: string[] | null | undefined,
): Promise<string[]> {
  const paths = incidencePhotoPaths(photoUrl, photoUrls)
  if (paths.length === 0) return []

  const { data, error } = await createSupabaseServiceClient().storage
    .from(INCIDENCE_PHOTOS_BUCKET)
    .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS)

  if (error) {
    console.error('[incidence-photo] no se pudieron firmar las fotos:', error.message)
    return []
  }

  return (data ?? [])
    .map((entry) => entry.signedUrl)
    .filter((url): url is string => typeof url === 'string' && url.length > 0)
}
