import { supabase } from '@/lib/supabase'

export const INCIDENCE_PHOTOS_BUCKET = 'incidence-photos'
const SIGNED_URL_TTL_SECONDS = 60 * 60

/**
 * Las filas antiguas guardaron una URL pública completa que nunca resolvió
 * (el bucket es privado). Nos quedamos con la ruta dentro del bucket.
 */
function photoPath(stored: string): string | null {
  if (!stored.startsWith('http')) return stored
  const marker = `/object/public/${INCIDENCE_PHOTOS_BUCKET}/`
  const at = stored.indexOf(marker)
  if (at === -1) return null
  return decodeURIComponent(stored.slice(at + marker.length).split('?')[0])
}

export function incidencePhotoPaths(
  photoUrl: string | null | undefined,
  photoUrls: string[] | null | undefined,
): string[] {
  const todas = [photoUrl, ...(photoUrls ?? [])]
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .map(photoPath)
    .filter((v): v is string => v !== null)
  return [...new Set(todas)]
}

export async function signIncidencePhotos(
  photoUrl: string | null | undefined,
  photoUrls: string[] | null | undefined,
): Promise<string[]> {
  const paths = incidencePhotoPaths(photoUrl, photoUrls)
  if (paths.length === 0) return []
  const { data, error } = await supabase.storage
    .from(INCIDENCE_PHOTOS_BUCKET)
    .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS)
  if (error) {
    console.warn('[incidence-photos] no se pudieron firmar las fotos:', error.message)
    return []
  }
  return (data ?? [])
    .map((entry) => entry.signedUrl)
    .filter((url): url is string => typeof url === 'string' && url.length > 0)
}
