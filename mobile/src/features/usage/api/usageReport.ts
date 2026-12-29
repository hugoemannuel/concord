// Cópia do desktop (frontend/src/renderer/src/features/usage/api/usageReport.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

// GET /obs/usage (backend: internal/usageobs/report.go): só totais. Número nulo =
// menos de `floor` pessoas, ou ainda sem dado.

/** Como ler o número da função. */
export type UsageStatus =
  | 'muito'
  | 'medio'
  | 'pouco'
  | 'quase_nada'
  | 'ninguem'
  | 'nova'
  | 'restrita'
  | 'contando'
  | 'nao_medida'

export type UsageTrend = 'sobe' | 'desce' | 'igual'

export interface UsageChange {
  people: number | null
  before: number | null
}

export interface UsageDay {
  day: string
  people: number | null
  week: number | null
  month: number | null
}

/** Quem criou a conta na semana e que parte (%) estava ativa depois. */
export interface UsageCohort {
  week: string
  signups: number
  d1: number | null
  d7: number | null
  d30: number | null
}

export interface UsageSlice {
  value: string
  people: number | null
}

export interface UsageFeatureRow {
  key: string
  source: 'banco' | 'servidor' | 'app' | 'nenhuma'
  limited: boolean
  status: UsageStatus
  people: number | null
  /** % das pessoas ativas que podiam ser contadas. */
  share: number | null
  times: number | null
  /** % de quem usou há 7 dias ou mais e usou de novo em outra semana. */
  returned: number | null
  trend?: UsageTrend
  /** Desde que dia é contada. */
  since?: string
}

export interface UsageReportData {
  days: number
  through: string
  signals_since: string
  floor: number
  active: { day: UsageChange; week: UsageChange; month: UsageChange }
  series: UsageDay[]
  signups: UsageChange
  cohorts: UsageCohort[]
  platforms: UsageSlice[]
  versions: UsageSlice[]
  features: UsageFeatureRow[]
}

export function fetchUsageReport(days: number): Promise<UsageReportData> {
  return request<UsageReportData>(`/obs/usage?days=${days}`)
}
