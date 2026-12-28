import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ColorPicker } from '../../../shared/ui/colorPicker/ColorPicker'
import { IconButton } from '../../../shared/ui/IconButton'
import { SliderField } from '../../../shared/ui/SliderField'
import { addStop, fillInk, GRADIENT_ANGLES, MAX_FILL_COLORS, MIN_GRADIENT_COLORS, removeStop, setStop, withAngle, type Fill } from '../lib/bannerFill'
import { ArrowGrid } from './ArrowGrid'

const DIRECTIONS = GRADIENT_ANGLES.map((d) => ({ id: String(d.angle), label: d.label, arrow: d.angle }))

interface GradientStopsProps {
  stops: string[]
  selected: number
  onSelect: (index: number) => void
  onAdd: () => void
  onRemove: () => void
}

/** As cores do degradê: tocar escolhe qual o seletor edita; mais uma e tirar a escolhida. */
function GradientStops({ stops, selected, onSelect, onAdd, onRemove }: GradientStopsProps) {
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

/** Um preenchimento já aberto: as cores do degradê (ou a única), o seletor completo e a direção. */
export function FillControls<T extends Fill>({ label, value, onChange }: { /** O que está sendo pintado, em minúsculas ("banner", "fundo"). */ label: string; value: T; onChange: (fill: T) => void }) {
  const [picked, setPicked] = useState(0)
  const stops = value.colors ?? []
  const angle = value.angle ?? 0
  const gradient = stops.length >= MIN_GRADIENT_COLORS
  const selected = Math.min(picked, Math.max(stops.length - 1, 0))
  const add = (): void => {
    onChange(addStop(value))
    setPicked(stops.length)
  }
  return (
    <View style={styles.controls}>
      {gradient ? <GradientStops stops={stops} selected={selected} onSelect={setPicked} onAdd={add} onRemove={() => onChange(removeStop(value, selected))} /> : null}
      <ColorPicker label={gradient ? `Cor ${selected + 1} do degradê` : `Cor do ${label}`} value={stops[selected]} onChange={(hex) => onChange(setStop(value, selected, hex))} />
      {gradient ? (
        <>
          <ArrowGrid label="Direção do degradê" options={DIRECTIONS} value={String(angle)} columns={4} onPick={(id) => onChange(withAngle(value, Number(id)))} />
          <SliderField label="Ângulo" value={angle} min={0} max={359} step={5} display={`${angle}°`} onChange={(next) => onChange(withAngle(value, next))} />
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  controls: { gap: spacing.md },
  stops: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  stop: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal },
  stopOn: { borderWidth: 2, borderColor: colors.textStrong }
})
