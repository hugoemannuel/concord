import { PeriodPicker as Picker } from '../../../shared/ui/PeriodPicker'
import { PERIODS } from '../lib/panelRoute'

/** Seletor do período do painel (vale para todas as abas, menos a que tem os seus). */
export function PeriodPicker({
  periods = PERIODS,
  ...props
}: {
  periods?: number[]
  days: number
  onChange: (days: number) => void
}): React.JSX.Element {
  return <Picker periods={periods} {...props} />
}
