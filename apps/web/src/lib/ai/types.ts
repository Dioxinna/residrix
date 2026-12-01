import type { IncidenceCategory, IncidenceUrgency } from '@residrix/types'

export type ProviderType =
  | 'plumber'
  | 'electrician'
  | 'elevator_technician'
  | 'cleaner'
  | 'locksmith'
  | 'glazier'
  | 'general_maintenance'

export const PROVIDER_LABEL: Record<ProviderType, string> = {
  plumber: 'Fontanero',
  electrician: 'Electricista',
  elevator_technician: 'Técnico de ascensor',
  cleaner: 'Limpieza',
  locksmith: 'Cerrajero',
  glazier: 'Cristalero',
  general_maintenance: 'Mantenimiento general',
}

export interface AIClassifyInput {
  description: string
  photoUrl?: string
}

export interface AIClassifyOutput {
  urgency: IncidenceUrgency
  category: IncidenceCategory
  summary: string
  suggested_response: string
  suggested_provider: ProviderType | null
  /**
   * Clave semántica para agrupar incidencias similares dentro de una comunidad.
   * Ejemplos: "elevator-stuck", "leak-bathroom", "lobby-light-out".
   * Slug minúsculas, palabras separadas por guiones, máximo 4 palabras.
   */
  group_key: string
}

/** Una incidencia abierta del mismo remitente, como contexto del triaje. */
export interface OpenForTriage {
  reference: number
  title: string
}

export interface TriageInput {
  text: string
  /** Vacío si el remitente no tiene ninguna abierta, o si aún no se sabe quién es. */
  abiertas: OpenForTriage[]
}

export interface TriageOutput {
  /** false para un «gracias», un saludo o publicidad. */
  is_incidence: boolean
  /** Una frase explicando el veredicto. Se enseña en la bandeja. */
  reason: string
  /**
   * Referencia de la incidencia abierta que este mensaje continúa, o null
   * si abre una nueva. Se valida contra `abiertas`: un número inventado se
   * descarta y manda la regla de respaldo.
   */
  continues_reference: number | null
}

export interface MeetingSummaryInput {
  transcript: string
  communityName: string
  meetingDate: string  // ISO date YYYY-MM-DD
  title: string
}

export interface MeetingSummaryOutput {
  /** Markdown con secciones: Resumen, Temas tratados, Acuerdos, Pendientes. */
  summary: string
}

export type AIProviderName = 'anthropic' | 'groq'

export interface AIProvider {
  name: AIProviderName
  classifyIncidence(input: AIClassifyInput): Promise<AIClassifyOutput>
  /**
   * Primera criba de lo que entra por WhatsApp o correo, antes de que
   * exista ninguna incidencia. Decide dos cosas en una sola llamada para no
   * pagar dos por cada mensaje.
   */
  triageMessage(input: TriageInput): Promise<TriageOutput>
  summarizeMeeting(input: MeetingSummaryInput): Promise<MeetingSummaryOutput>
}
