import { PeriodPicker as Picker } from '../../../shared/ui/PeriodPicker'
import { PERIODS } from '../lib/panelRoute'

/** Seletor do período do painel (vale para todas as abas). */
export function PeriodPicker(props: {
  days: number
  onChange: (days: number) => void
}): React.JSX.Element {
  return <Picker periods={PERIODS} {...props} />
}
