import { trendArrow, trendOf, trendText, type Measure } from '../../lib/compare'
import { ArrowUpIcon } from '../../../../shared/ui/icons'

const TONE: Partial<Record<ReturnType<typeof trendOf>, string>> = {
  melhor: 'text-success',
  pior: 'text-warning'
}

interface TrendProps {
  now: number
  before: number | null | undefined
  measure: Measure
  format: (value: number) => string
  /** Na tabela: só aparece quando mudou de verdade. */
  quiet?: boolean
}

/** "piorou, antes 120 ms", com a seta de para onde o número foi. */
export function Trend({
  now,
  before,
  measure,
  format,
  quiet = false
}: TrendProps): React.JSX.Element | null {
  const trend = trendOf(now, before, measure)
  if (quiet && (trend === 'igual' || trend === 'sem-base')) return null
  const arrow = trendArrow(now, before, trend)
  return (
    <span className={`inline-flex items-center gap-1 ${TONE[trend] ?? 'text-muted'}`}>
      {arrow && (
        <ArrowUpIcon size={12} className={`shrink-0 ${arrow === 'desce' ? 'rotate-180' : ''}`} />
      )}
      {trendText(trend, format(before ?? 0))}
    </span>
  )
}
