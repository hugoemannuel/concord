import { Pressable, StyleSheet, Text } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'

interface OptionCardProps {
  label: string
  /** Linhas de baixo (o preço, quanto dá para enviar, por que não vale). */
  hints?: string[]
  /** Escolha marcada (os valores); sem ela, é um botão que segue adiante. */
  selected?: boolean
  disabled?: boolean
  wide?: boolean
  onPress: () => void
}

/** Cartão de escolha do fluxo de pontos: valor, meio de pagamento, moeda e forma de enviar. */
export function OptionCard({ label, hints = [], selected, disabled = false, wide = true, onPress }: OptionCardProps) {
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'radio'}
      accessibilityLabel={[label, ...hints].join(', ')}
      accessibilityState={{ disabled, ...(selected === undefined ? {} : { checked: selected }) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.card, !wide && styles.half, selected && styles.selected, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Text style={styles.label}>{label}</Text>
      {hints.map((h) => (
        <Text key={h} style={styles.hint}>
          {h}
        </Text>
      ))}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { minHeight: 56, justifyContent: 'center', gap: 2, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgSurface, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  half: { flexGrow: 1, flexBasis: 130 },
  selected: { borderColor: colors.brand, backgroundColor: colors.bgAccent },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  label: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
