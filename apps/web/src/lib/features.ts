import type { TierKey } from './stripe'

export type FeatureKey =
  | 'incidents'
  | 'intake'
  | 'documents'
  | 'announcements'
  | 'expenses'
  | 'ai_assistant'
  | 'providers'
  | 'rentals'
  | 'settlements'
  | 'meeting_transcripts'
  | 'auto_reports'
  | 'priority_support'

export const FEATURE_MIN_TIER: Record<FeatureKey, TierKey> = {
  incidents: 'base',
  intake: 'base',
  documents: 'base',
  announcements: 'base',
  expenses: 'base',
  ai_assistant: 'pro',
  providers: 'pro',
  rentals: 'pro',
  settlements: 'pro',
  meeting_transcripts: 'total',
  auto_reports: 'total',
  priority_support: 'total',
}

export const FEATURE_LABEL: Record<FeatureKey, string> = {
  incidents: 'Gestión de incidencias',
  intake: 'Incidencias por WhatsApp y correo',
  documents: 'Documentación compartida',
  announcements: 'Comunicados',
  expenses: 'Gastos básicos',
  ai_assistant: 'Agente IA de incidencias',
  providers: 'Gestión de proveedores',
  rentals: 'Gestión de alquileres',
  settlements: 'Liquidaciones',
  meeting_transcripts: 'Transcripción de juntas',
  auto_reports: 'Informes automáticos',
  priority_support: 'Soporte prioritario',
}

export const TIER_RANK: Record<TierKey, number> = { base: 0, pro: 1, total: 2 }
export const TIER_NAME: Record<TierKey, string> = { base: 'Base', pro: 'Pro', total: 'Total' }

export function tierIncludes(tier: TierKey, feature: FeatureKey): boolean {
  return TIER_RANK[tier] >= TIER_RANK[FEATURE_MIN_TIER[feature]]
}

export function featuresForTier(tier: TierKey): FeatureKey[] {
  return (Object.keys(FEATURE_MIN_TIER) as FeatureKey[]).filter((f) => tierIncludes(tier, f))
}

/**
 * Qué funciones se anuncian en los planes.
 *
 * Las que están fuera del menú del panel siguen funcionando y siguen
 * gateadas por plan, pero no se venden: prometer en la página de precios
 * algo que el administrador no encuentra al entrar es peor que no ofrecerlo.
 * Se vuelven a listar el día que vuelvan al menú.
 */
const UNLISTED: ReadonlySet<FeatureKey> = new Set<FeatureKey>([
  'documents',
  'expenses',
  'settlements',
  'auto_reports',
])

export function isListed(feature: FeatureKey): boolean {
  return !UNLISTED.has(feature)
}
