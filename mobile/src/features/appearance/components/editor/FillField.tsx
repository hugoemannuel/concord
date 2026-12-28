import { StyleSheet, View } from 'react-native'
import { colors, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { GRADIENT_DIRECTIONS } from '../../../profile/lib/profileThemeExtras'
import { ChipGroup, ColorField, type ChipOption } from '../../../settings/components/profile/controls'
import { addStop, removeStop, withAngle, withMode, withStop, type FillMode } from '../../lib/fillEditor'
import { MAX_GRADIENT_COLORS, type FillField as Field, type Gradient } from '../../lib/themeInput'
import type { GroupProps } from './EditorGroup'

const MODES: ChipOption[] = [
  { id: 'solid', label: 'Sólido' },
  { id: 'linear', label: 'Degradê' },
  { id: 'radial', label: 'Radial' }
]
const DIRECTIONS: ChipOption[] = GRADIENT_DIRECTIONS.map((d) => ({ id: String(d.angle), label: d.label, icon: 'arrow-up', turn: d.angle, iconOnly: true }))

type FieldProps = GroupProps & { label: string; field: Field }

/** As cores depois da primeira e, no linear, para onde o degradê vai. */
function GradientFields({ label, field, draft, update, gradient }: FieldProps & { gradient: Gradient }) {
  const key = `${field}-gradient`
  const set = (gradients: typeof draft.gradients, k = key): void => update({ gradients }, k)
  return (
    <>
      {gradient.colors.map((color, i) => (
        <ColorField key={i} label={`Cor ${i + 2}`} value={color} onChange={(c) => set(withStop(draft, field, i, c), `${key}-${i}`)} />
      ))}
      <View style={styles.row}>
        {gradient.colors.length < MAX_GRADIENT_COLORS ? <Button title="Cor" label={`${label}: adicionar cor`} variant="secondary" onPress={() => set(addStop(draft, field))} /> : null}
        {gradient.colors.length > 1 ? <Button title="Tirar a última cor" variant="secondary" onPress={() => set(removeStop(draft, field))} /> : null}
      </View>
      {gradient.type === 'linear' ? <ChipGroup label={`${label}: direção do degradê`} options={DIRECTIONS} value={String(gradient.angle)} onPick={(angle) => set(withAngle(draft, field, Number(angle)))} /> : null}
    </>
  )
}

/** Uma cor que pode virar degradê (duas ou três cores, linear ou radial). */
export function FillField(props: FieldProps) {
  const { label, field, draft, update } = props
  const gradient = draft.gradients[field]
  return (
    <View style={styles.box}>
      <ColorField label={label} value={draft[field]} onChange={(c) => update({ [field]: c }, field)} />
      <ChipGroup label={`${label}: tipo de preenchimento`} options={MODES} value={gradient?.type ?? 'solid'} onPick={(mode) => update({ gradients: withMode(draft, field, mode as FillMode) }, `${field}-gradient`)} />
      {gradient ? <GradientFields {...props} gradient={gradient} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, padding: spacing.sm, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }
})
