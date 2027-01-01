import { StyleSheet, View } from 'react-native'
import { darkColors, radius } from '../../../shared/theme/tokens'
import { PEN_COLORS, PEN_WIDTHS, type Pen } from '../lib/strokes'
import { Choice, ChoiceRow } from './Choice'

export function ColorChoices({ color, onColor }: { color: string; onColor: (color: string) => void }) {
  return PEN_COLORS.map(({ value, label }) => (
    <Choice key={value} label={label} selected={color === value} onSelect={() => onColor(value)}>
      <View style={[styles.color, { backgroundColor: value }]} />
    </Choice>
  ))
}

/** Cor e espessura do traço. */
export function PenBar({ pen, onPen }: { pen: Pen; onPen: (pen: Pen) => void }) {
  return (
    <ChoiceRow>
      <ColorChoices color={pen.color} onColor={(color) => onPen({ ...pen, color })} />
      {PEN_WIDTHS.map(({ value, label, dot }) => (
        <Choice key={value} label={label} selected={pen.width === value} onSelect={() => onPen({ ...pen, width: value })}>
          <View style={[styles.dot, { width: dot, height: dot }]} />
        </Choice>
      ))}
    </ChoiceRow>
  )
}

const styles = StyleSheet.create({
  color: { width: 24, height: 24, borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.6)' },
  dot: { borderRadius: radius.pill, backgroundColor: darkColors.white }
})
