// Cópia do desktop (frontend/src/renderer/src/features/usage/lib/featureGroups.ts): mantenha os dois iguais.
import type { UsageFeatureRow, UsageStatus } from '../api/usageReport'

/** A ordem da tela: do mais usado ao que ninguém usa; depois, o que não dá para julgar. */
export const STATUS_ORDER: UsageStatus[] = [
  'muito',
  'medio',
  'pouco',
  'quase_nada',
  'ninguem',
  'nova',
  'restrita',
  'contando',
  'nao_medida'
]

export interface FeatureGroup {
  status: UsageStatus
  rows: UsageFeatureRow[]
}

/** Para ordenar: escondido (nulo) é de 1 a 4 pessoas, entre o contado e o zero. */
const weight = (row: UsageFeatureRow): number => row.share ?? (row.people === 0 ? 0 : 0.5)

export function groupFeatures(rows: UsageFeatureRow[]): FeatureGroup[] {
  return STATUS_ORDER.map((status) => ({
    status,
    rows: rows.filter((r) => r.status === status).sort((a, b) => weight(b) - weight(a))
  })).filter((g) => g.rows.length > 0)
}
