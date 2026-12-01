import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'
import { fetchWhatsAppMedia } from '@/lib/whatsapp/client'

type Service = SupabaseClient<Database>

export const INTAKE_MEDIA_BUCKET = 'intake-media'
export const SIGNED_URL_TTL_SECONDS = 60 * 60

/**
 * Lo que admite el bucket (migración 021). Un PDF o un vídeo se descarta
 * aquí en vez de que lo rechace Storage con un error menos claro.
 */
const ACEPTADOS = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic'])

const EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
}

/**
 * Baja los adjuntos de un mensaje entrante y los guarda en el bucket
 * privado. Ruta `<intake_message_id>/<n>.<ext>`: el mensaje ya existe
 * cuando se llama, y así las fotos quedan atadas a él aunque todavía no
 * sepamos de qué comunidad es.
 *
 * Nunca lanza. Una foto que no se puede bajar no debe impedir que el aviso
 * se registre: el texto es lo que importa.
 */
export async function storeIntakeMedia(
  intakeMessageId: string,
  mediaIds: string[],
  supabase: Service,
): Promise<string[]> {
  const rutas: string[] = []

  for (const [indice, mediaId] of mediaIds.entries()) {
    try {
      const media = await fetchWhatsAppMedia(mediaId)
      if (!media) continue

      const tipo = media.mimeType.split(';')[0].trim().toLowerCase()
      if (!ACEPTADOS.has(tipo)) {
        console.warn(`[intake/media] ${mediaId} es ${tipo}, no se guarda`)
        continue
      }

      const ruta = `${intakeMessageId}/${indice}.${EXTENSION[tipo]}`
      const { error } = await supabase.storage
        .from(INTAKE_MEDIA_BUCKET)
        .upload(ruta, media.bytes, { contentType: tipo, upsert: true })

      if (error) {
        console.error(`[intake/media] no se pudo subir ${ruta}:`, error.message)
        continue
      }
      rutas.push(ruta)
    } catch (err) {
      console.error(`[intake/media] ${mediaId} falló:`, err)
    }
  }

  return rutas
}

/**
 * URLs firmadas para enseñar esas fotos. Se firma con el cliente que se le
 * pase: desde la bandeja va el rol de servicio, porque un mensaje sin
 * vincular no lo ve ninguna policy.
 */
export async function signIntakeMedia(
  paths: string[],
  supabase: Pick<Service, 'storage'>,
): Promise<string[]> {
  if (paths.length === 0) return []

  const { data, error } = await supabase.storage
    .from(INTAKE_MEDIA_BUCKET)
    .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS)

  if (error || !data) {
    console.error('[intake/media] no se pudieron firmar:', error?.message)
    return []
  }

  // Una ruta que ya no existe devuelve error en su fila: se cae sola en vez
  // de romper la página entera.
  return data.map((d) => d.signedUrl).filter((u): u is string => typeof u === 'string')
}
