// Cópia do desktop (frontend/src/renderer/src/features/usage/lib/usageFormat.ts): mantenha os dois iguais.
import type { UsageFeatureRow } from '../api/usageReport'
import { dayLabel } from '../../serverstats/lib/statsFormat'
import { numberLabel } from '../../../shared/lib/numberLabel'
import { COPY, TREND_COPY } from './usageCopy'

// Números da aba Uso em texto. Puro.

/** "1.234"; nulo = grupo pequeno demais para mostrar. */
export function countLabel(people: number | null, floor: number): string {
  return people === null ? COPY.few(floor) : numberLabel(people, 0)
}

/** A parte das pessoas ativas; vazio quando o grupo é pequeno. */
export function shareLabel({ share, people }: Pick<UsageFeatureRow, 'share' | 'people'>): string {
  if (share === null) return ''
  return share === 0 && people !== 0 ? COPY.lessThanOne : `${share}%`
}

/** O que se sabe da função, do mais importante ao menos. */
export function featureFacts(row: UsageFeatureRow, floor: number): string[] {
  if (row.status === 'nao_medida') return []
  if (row.status === 'contando') return row.since ? [COPY.since(dayLabel(row.since))] : []
  const facts = [COPY.people(countLabel(row.people, floor))]
  if (row.times) facts.push(COPY.times(numberLabel(row.times, 0)))
  if (row.trend) facts.push(TREND_COPY[row.trend])
  if (row.returned !== null) facts.push(COPY.returned(row.returned))
  return facts
}
