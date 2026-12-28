import type { Term } from '../../lib/glossary'
import type { Measure } from '../../lib/compare'
import { StatTile } from '../../../../shared/ui/StatTile'
import { HelpTip } from './HelpTip'
import { Trend } from './Trend'

interface MetricTileProps {
  label: string
  term?: Term
  value: number
  format: (value: number) => string
  /** O mesmo número no período anterior (sem ele, não compara). */
  before?: number | null
  measure?: Measure
  /** Pedidos de menos para o número querer dizer algo. */
  tooFew?: boolean
}

/** Um número do resumo, com a explicação e a comparação com antes. */
export function MetricTile({
  label,
  term,
  value,
  format,
  before,
  measure,
  tooFew = false
}: MetricTileProps): React.JSX.Element {
  const title = (
    <div className="flex min-h-6 items-center gap-1">
      {label}
      {term && <HelpTip term={term} about={label} />}
    </div>
  )
  if (tooFew) return <StatTile label={title} value="—" hint="poucos dados para medir" />
  const hint = measure && before != null && (
    <Trend now={value} before={before} measure={measure} format={format} />
  )
  return <StatTile label={title} value={format(value)} hint={hint} />
}
