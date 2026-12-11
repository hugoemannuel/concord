import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'

interface Option<T> {
  value: T
  label: string
}

interface OptionListProps<T> {
  label: string
  options: readonly Option<T>[]
  value: T
  onChange: (value: T) => void
  hint?: string
  /** Em pílulas lado a lado (listas curtas e de rótulos curtos); senão, uma por linha. */
  chips?: boolean
}

/** Escolha de uma opção (o <select> do desktop): radio acessível, em linhas ou pílulas. */
export function OptionList<T extends string | number>({ label, options, value, onChange, hint, chips = false }: OptionListProps<T>) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={chips ? styles.chips : styles.list}>
        {options.map((o) => {
          const checked = o.value === value
          return (
            <Pressable
              key={String(o.value)}
              accessibilityRole="radio"
              accessibilityLabel={o.label}
              accessibilityState={{ checked }}
              onPress={() => onChange(o.value)}
              style={({ pressed }) => [chips ? styles.chip : styles.row, checked && (chips ? styles.chipOn : null), pressed && styles.pressed]}
            >
              {chips ? null : <Ionicons name={checked ? 'radio-button-on' : 'radio-button-off'} size={20} color={checked ? colors.brand : colors.interactiveMuted} />}
              <Text style={[styles.text, checked && chips && styles.textOn]}>{o.label}</Text>
            </Pressable>
          )
        })}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  list: { borderRadius: radius.md, backgroundColor: colors.bgInput, overflow: 'hidden' },
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  chipOn: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.2)' },
  pressed: { opacity: 0.75 },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  textOn: { color: colors.textStrong, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
