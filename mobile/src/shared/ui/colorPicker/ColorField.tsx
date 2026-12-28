import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../theme/tokens'
import { ColorPicker } from './ColorPicker'

/** Cores prontas para um toque, embaixo do seletor livre. */
export const PALETTE = ['#5865f2', '#7c3aed', '#db2777', '#dc2626', '#ea580c', '#ca8a04', '#16a34a', '#0891b2', '#334155', '#111827', '#ffffff', '#f97316', '#34d399', '#60a5fa', '#c084fc', '#f472b6']

interface ColorFieldProps {
  label: string
  value: string
  onChange: (color: string) => void
}

/** Uma cor: a amostra abre o seletor livre (saturação, brilho, matiz e código) e as cores prontas. */
export function ColorField({ label, value, onChange }: ColorFieldProps) {
  const [open, setOpen] = useState(false)
  return (
    <View style={styles.field}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} style={styles.head}>
        <View style={[styles.swatch, { backgroundColor: value }]} />
        <Text style={styles.label}>{label}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.interactiveNormal} />
      </Pressable>
      {open ? (
        <View style={styles.body}>
          <ColorPicker value={value} label={label} onChange={onChange} />
          <View style={styles.palette}>
            {PALETTE.map((c) => (
              <Pressable key={c} accessibilityRole="button" accessibilityLabel={`${label}: ${c}`} accessibilityState={{ selected: value === c }} onPress={() => onChange(c)} style={[styles.ready, { backgroundColor: c }, value === c && styles.readyOn]} />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  head: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 32, height: 32, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal },
  label: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm },
  body: { gap: spacing.md },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  ready: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal },
  readyOn: { borderWidth: 2, borderColor: colors.textStrong }
})
