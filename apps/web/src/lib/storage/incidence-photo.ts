import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'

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
  return decodeURIComponent(stored.slice(at + marker.length))
}

/**
 * Enlace temporal para mostrar la foto. Devuelve null si no se puede firmar,
 * para que la pantalla siga pintándose sin la imagen.
 */
export async function signIncidencePhoto(
  supabase: SupabaseClient<Database>,
  stored: string | null | undefined,
): Promise<string | null> {
  if (!stored) return null

  const path = incidencePhotoPath(stored)
  if (!path) return null

  const { data, error } = await supabase.storage
    .from(INCIDENCE_PHOTOS_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS)

  if (error) {
    console.error('[incidence-photo] no se pudo firmar la foto:', error.message)
    return null
  }
  return data?.signedUrl ?? null
}
