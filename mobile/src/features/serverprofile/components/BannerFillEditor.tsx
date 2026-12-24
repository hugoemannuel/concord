import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { SelectField } from '../../../shared/ui/SelectField'
import { ChipGroup, ColorField } from '../../settings/components/profile/controls'
import type { ServerArt } from '../api/serverProfile'
import { addStop, fillInk, fillMode, GRADIENT_ANGLES, MAX_FILL_COLORS, MIN_GRADIENT_COLORS, removeStop, setStop, startGradient, startSolid, withAngle } from '../lib/bannerFill'

const MODES = [
  { id: 'solid', label: 'Cor única' },
  { id: 'gradient', label: 'Degradê' }
]

/** As opções de direção; um ângulo livre (feito no computador) entra na lista como está. */
function directionOptions(angle: number) {
  const known = GRADIENT_ANGLES.map((d) => ({ value: String(d.angle), label: d.label as string }))
  return known.some((d) => d.value === String(angle)) ? known : [...known, { value: String(angle), label: `${angle}°` }]
}

function GradientStops({ colors: stops, selected, onSelect, onAdd, onRemove }: { colors: string[]; selected: number; onSelect: (index: number) => void; onAdd: () => void; onRemove: () => void }) {
  return (
    <View accessibilityLabel="Cores do degradê" style={styles.stops}>
      {stops.map((color, i) => (
        <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Cor ${i + 1} (${color})`} accessibilityState={{ selected: i === selected }} onPress={() => onSelect(i)} style={[styles.stop, { backgroundColor: color }, i === selected && styles.stopOn]}>
          {i === selected ? <Ionicons name="checkmark" size={18} color={fillInk([color]) === 'light' ? '#ffffff' : '#000000'} /> : null}
        </Pressable>
      ))}
      {stops.length < MAX_FILL_COLORS ? <Button title="Mais uma cor" variant="secondary" onPress={onAdd} /> : null}
      {stops.length > MIN_GRADIENT_COLORS ? <IconButton icon="trash-outline" label={`Tirar a cor ${selected + 1}`} onPress={onRemove} /> : null}
    </View>
  )
}

/** Cor própria do banner: uma cor só ou um degradê de 2 a 4 cores. */
export function BannerFillEditor({ value, onChange }: { value: ServerArt; onChange: (art: ServerArt) => void }) {
  const [picked, setPicked] = useState(0)
  const mode = fillMode(value)
  const stops = value.colors ?? []
  const selected = Math.min(picked, Math.max(stops.length - 1, 0))
  const add = (): void => {
    onChange(addStop(value))
    setPicked(stops.length)
  }
  return (
    <View style={styles.editor}>
      <ChipGroup label="Banner: cor própria" options={MODES} value={mode} onPick={(id) => onChange(id === 'solid' ? startSolid(value) : startGradient(value))} />
      {mode === 'gradient' ? <GradientStops colors={stops} selected={selected} onSelect={setPicked} onAdd={add} onRemove={() => onChange(removeStop(value, selected))} /> : null}
      {mode !== 'palette' ? <ColorField key={`${mode}-${selected}-${stops.length}`} label={mode === 'gradient' ? `Cor ${selected + 1} do degradê` : 'Cor do banner'} value={stops[selected]} onChange={(hex) => onChange(setStop(value, selected, hex))} /> : null}
      {mode === 'gradient' ? <SelectField label="Direção do degradê" options={directionOptions(value.angle ?? 0)} value={String(value.angle ?? 0)} onChange={(a) => onChange(withAngle(value, Number(a)))} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  editor: { gap: spacing.md },
  stops: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  stop: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal },
  stopOn: { borderWidth: 2, borderColor: colors.textStrong }
})
