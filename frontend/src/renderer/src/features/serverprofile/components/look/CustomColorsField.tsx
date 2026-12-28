import ColorPicker from '../../../../shared/ui/colorPicker/ColorPicker'
import Fold from '../../../../shared/ui/Fold'
import { ChipGroup, SubLabel } from '../../../settings/components/profile/controls'
import type { ServerTheme } from '../../api/serverProfile'
import { backgroundMode, withBackgroundMode, withDetailMode, type BackgroundMode, type DetailField } from '../../lib/colorModes'
import { withCustom } from '../../lib/themeCustom'
import FillControls from '../FillControls'
import LookWarnings from './LookWarnings'

interface FieldProps {
  theme: ServerTheme
  onChange: (next: ServerTheme) => void
}

const AUTO = { id: 'auto', label: 'Automática' }
const BACKGROUND_MODES = [AUTO, { id: 'solid', label: 'Cor única' }, { id: 'gradient', label: 'Degradê' }]
const DETAIL_MODES = [AUTO, { id: 'custom', label: 'Escolher cor' }]

/** A cor do fundo: a do tema, uma cor só ou um degradê de 2 a 4 cores. */
function BackgroundColor({ theme, onChange }: FieldProps): React.JSX.Element {
  const mode = backgroundMode(theme)
  return (
    <div className="flex flex-col gap-2">
      <SubLabel>Cor do fundo</SubLabel>
      <ChipGroup
        label="Cor do fundo"
        options={BACKGROUND_MODES}
        value={mode}
        onPick={(id) => onChange(withBackgroundMode(theme, id as BackgroundMode))}
        className="grid-cols-3"
      />
      {theme.custom && mode !== 'auto' && (
        <FillControls label="fundo" value={theme.custom} onChange={(custom) => onChange({ ...theme, custom })} />
      )}
    </div>
  )
}

/** Uma cor que pode ficar no automático (sai do fundo) ou ser escolhida. */
function DetailColor({ theme, onChange, field, label }: FieldProps & { field: DetailField; label: string }): React.JSX.Element {
  const value = theme.custom?.[field]
  return (
    <div className="flex flex-col gap-2">
      <SubLabel>{label}</SubLabel>
      <ChipGroup
        label={label}
        options={DETAIL_MODES}
        value={value ? 'custom' : 'auto'}
        onPick={(id) => onChange(withDetailMode(theme, field, id as 'auto' | 'custom'))}
        className="grid-cols-3"
      />
      {value && (
        <div className="w-full sm:max-w-xs">
          <ColorPicker label={label} value={value} onChange={(hex) => onChange(withCustom(theme, { [field]: hex }))} />
        </div>
      )}
    </div>
  )
}

/** As cores feitas à mão, recolhidas: quem só quer um fundo pronto nem precisa abrir. */
export default function CustomColorsField(props: FieldProps): React.JSX.Element {
  return (
    <Fold title="Personalizar as cores">
      <div className="flex flex-col gap-5 pt-2">
        <BackgroundColor {...props} />
        <DetailColor {...props} field="border" label="Cor da borda" />
        <DetailColor {...props} field="text" label="Cor do texto" />
        <LookWarnings theme={props.theme} />
      </div>
    </Fold>
  )
}
