import { fetchWhatsAppMedia } from '@/lib/whatsapp/client'
import { transcribeAudio } from '@/lib/ai/transcribe'
import { checkRateLimit } from '@/lib/ratelimit'
import { recordAIUsage } from '@/lib/ai/usage'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@residrix/supabase'

type Service = SupabaseClient<Database>

/**
 * Mucha gente de la que escribe a un administrador de fincas prefiere
 * mandar una nota de voz antes que escribir. Hasta ahora se perdían: el
 * parser ni siquiera recogía el id del audio.
 *
 * Se transcriben y el texto hace de cuerpo del mensaje, así que a partir de
 * ahí todo lo demás —triaje, clasificación, hilo— funciona igual que si lo
 * hubiera escrito.
 */
const TOPE_DIARIO = {
  requests: 10,
  window: '24 h',
  prefix: 'intake-voice',
} as const

/** Whisper en Groq admite 25 MB. Por encima no merece ni intentarlo. */
const MAX_BYTES = 25 * 1024 * 1024

const EXTENSION: Record<string, string> = {
  'audio/ogg': 'ogg',
  'audio/opus': 'opus',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/amr': 'amr',
  'audio/wav': 'wav',
  'audio/webm': 'webm',
}

/**
 * Devuelve el texto de todas las notas de voz del mensaje, unidas. Null si
 * no hay nada que transcribir o si no se pudo: nunca lanza, porque una
 * transcripción fallida no debe impedir que el aviso se registre.
 */
export async function transcribeVoiceNotes(
  audioIds: string[],
  identifier: string,
  firmId: string | null,
  supabase: Service,
): Promise<string | null> {
  if (audioIds.length === 0) return null

  const tope = await checkRateLimit(TOPE_DIARIO, identifier)
  if (!tope.success) {
    console.warn(`[intake/voice] tope diario alcanzado por ${identifier}`)
    return null
  }

  const trozos: string[] = []

  for (const audioId of audioIds) {
    try {
      const media = await fetchWhatsAppMedia(audioId)
      if (!media) continue

      if (media.bytes.byteLength > MAX_BYTES) {
        console.warn(`[intake/voice] ${audioId} pesa demasiado, se descarta`)
        continue
      }

      const tipo = media.mimeType.split(';')[0].trim().toLowerCase()
      // Whisper reconoce el formato por el contenido, pero la extensión
      // evita que rechace el fichero antes de mirarlo.
      const ext = EXTENSION[tipo] ?? 'ogg'
      const blob = new Blob([media.bytes], { type: tipo })

      const { text } = await transcribeAudio(blob, `${audioId}.${ext}`)
      await recordAIUsage(
        { firmId, kind: 'transcribe', provider: 'groq', model: 'whisper-large-v3-turbo' },
        supabase,
      )
      if (text.trim()) trozos.push(text.trim())
    } catch (err) {
      console.error(`[intake/voice] ${audioId} no se pudo transcribir:`, err)
      await recordAIUsage(
        { firmId, kind: 'transcribe', provider: 'groq', ok: false },
        supabase,
      )
    }
  }

  return trozos.length > 0 ? trozos.join('\n\n') : null
}
