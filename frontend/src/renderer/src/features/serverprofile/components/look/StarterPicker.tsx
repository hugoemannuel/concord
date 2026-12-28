import { STARTERS } from '../../../appearance/lib/starters'
import { ChipGroup } from '../../../settings/components/profile/controls'
import type { ServerTheme } from '../../api/serverProfile'
import { pickStarter } from '../../lib/themeCustom'
import { LOOK_GRID } from './lookGrid'

const OPTIONS = [{ id: '', label: 'Nenhum' }, ...STARTERS.map(({ id, label }) => ({ id, label }))]

/** Os fundos prontos do app; escolher um tira as cores feitas à mão. */
export default function StarterPicker({
  theme,
  onChange
}: {
  theme: ServerTheme
  onChange: (next: ServerTheme) => void
}): React.JSX.Element {
  return (
    <ChipGroup
      label="Ponto de partida do fundo"
      options={OPTIONS}
      value={theme.starter}
      onPick={(id) => onChange(pickStarter(theme, id))}
      className={LOOK_GRID}
    />
  )
}
