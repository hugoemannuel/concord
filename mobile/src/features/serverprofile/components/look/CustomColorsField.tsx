import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { ColorPicker } from '../../../../shared/ui/colorPicker/ColorPicker'
import { Fold } from '../../../../shared/ui/Fold'
import { ChipGroup, SubLabel } from '../../../settings/components/profile/controls'
import type { ServerTheme } from '../../api/serverProfile'
import { backgroundMode, withBackgroundMode, withDetailMode, type BackgroundMode, type DetailField } from '../../lib/colorModes'
import { withCustom } from '../../lib/themeCustom'
import { FillControls } from '../FillControls'
import { LookWarnings } from './LookWarnings'

interface FieldProps {
  theme: ServerTheme
  onChange: (next: ServerTheme) => void
}

const AUTO = { id: 'auto', label: 'Automática' }
const BACKGROUND_MODES = [AUTO, { id: 'solid', label: 'Cor única' }, { id: 'gradient', label: 'Degradê' }]
const DETAIL_MODES = [AUTO, { id: 'custom', label: 'Escolher cor' }]

/** A cor do fundo: a do tema, uma cor só ou um degradê de 2 a 4 cores. */
function BackgroundColor({ theme, onChange }: FieldProps) {
  const mode = backgroundMode(theme)
  return (
    <View style={styles.block}>
      <SubLabel>Cor do fundo</SubLabel>
      <ChipGroup label="Cor do fundo" options={BACKGROUND_MODES} value={mode} onPick={(id) => onChange(withBackgroundMode(theme, id as BackgroundMode))} />
      {theme.custom && mode !== 'auto' ? <FillControls label="fundo" value={theme.custom} onChange={(custom) => onChange({ ...theme, custom })} /> : null}
    </View>
  )
}

/** Uma cor que pode ficar no automático (sai do fundo) ou ser escolhida. */
function DetailColor({ theme, onChange, field, label }: FieldProps & { field: DetailField; label: string }) {
  const value = theme.custom?.[field]
  return (
    <View style={styles.block}>
      <SubLabel>{label}</SubLabel>
      <ChipGroup label={label} options={DETAIL_MODES} value={value ? 'custom' : 'auto'} onPick={(id) => onChange(withDetailMode(theme, field, id as 'auto' | 'custom'))} />
      {value ? <ColorPicker label={label} value={value} onChange={(hex) => onChange(withCustom(theme, { [field]: hex }))} /> : null}
    </View>
  )
}

/** As cores feitas à mão, recolhidas: quem só quer um fundo pronto nem precisa abrir. */
export function CustomColorsField(props: FieldProps) {
  return (
    <Fold title="Personalizar as cores">
      <View style={styles.fields}>
        <BackgroundColor {...props} />
        <DetailColor {...props} field="border" label="Cor da borda" />
        <DetailColor {...props} field="text" label="Cor do texto" />
        <LookWarnings theme={props.theme} />
      </View>
    </Fold>
  )
}

const styles = StyleSheet.create({
  fields: { gap: spacing.xl, paddingTop: spacing.sm },
  block: { gap: spacing.sm }
})
