import { STARTERS } from '../../../appearance/lib/starters'
import { ChipGroup } from '../../../settings/components/profile/controls'
import { LOOK_GRID } from './lookGrid'

const OPTIONS = [{ id: '', label: 'Nenhum' }, ...STARTERS.map(({ id, label }) => ({ id, label }))]

/** Os fundos prontos do app. */
export default function StarterPicker({ value, onChange }: { value: string; onChange: (starter: string) => void }): React.JSX.Element {
  return <ChipGroup label="Ponto de partida do fundo" options={OPTIONS} value={value} onPick={onChange} className={LOOK_GRID} />
}
