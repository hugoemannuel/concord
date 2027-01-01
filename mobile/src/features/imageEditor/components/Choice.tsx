import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { darkColors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { RIPPLE_ON_COLOR, Touchable } from '../../../shared/ui/Touchable'

interface ChoiceProps {
  label: string
  selected?: boolean
  onSelect: () => void
  /** Sem ele, aparece o próprio rótulo. */
  children?: ReactNode
}

/** Uma opção da barra de baixo (proporção, cor, espessura, girar). */
export function Choice({ label, selected, onSelect, children }: ChoiceProps) {
  return (
    <Touchable accessibilityLabel={label} accessibilityState={{ selected }} onPress={onSelect} ripple={RIPPLE_ON_COLOR} style={[styles.choice, selected && styles.selected]}>
      {children ?? <Text style={styles.text}>{label}</Text>}
    </Touchable>
  )
}

/** As opções da ferramenta, em quantas linhas precisar. */
export function ChoiceRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 2 },
  choice: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, paddingHorizontal: spacing.xs, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  selected: { backgroundColor: 'rgba(255, 255, 255, 0.25)' },
  text: { color: darkColors.textStrong, fontSize: fontSize.sm, fontWeight: '600' }
})
