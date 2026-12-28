import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { Input } from '../../../../shared/ui/Input'

interface ChipsFieldProps<T> {
  legend: string
  options: readonly { value: T; label: string }[]
  selected: readonly T[]
  /** Várias de uma vez (caixas de marcar) em vez de uma só. */
  multiple?: boolean
  onToggle: (value: T) => void
}

/** Opções em pílulas: uma só ou várias. */
export function ChipsField<T extends string | number>({ legend, options, selected, multiple = false, onToggle }: ChipsFieldProps<T>) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{legend}</Text>
      <View accessibilityRole={multiple ? undefined : 'radiogroup'} accessibilityLabel={legend} style={styles.chips}>
        {options.map((o) => {
          const checked = selected.includes(o.value)
          return (
            <Pressable
              key={o.value}
              accessibilityRole={multiple ? 'checkbox' : 'radio'}
              accessibilityLabel={o.label}
              accessibilityState={{ checked }}
              onPress={() => onToggle(o.value)}
              style={[styles.chip, checked && styles.chipOn]}
            >
              {checked ? <Ionicons name="checkmark" size={16} color={colors.textStrong} /> : null}
              <Text style={[styles.chipText, checked && styles.chipTextOn]}>{o.label}</Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

interface TextAreaFieldProps {
  label: string
  value: string
  max: number
  placeholder?: string
  onChange: (value: string) => void
}

/** Texto longo, com o contador embaixo. */
export function TextAreaField({ label, value, max, placeholder, onChange }: TextAreaFieldProps) {
  return (
    <View style={styles.field}>
      <Input label={label} value={value} onChangeText={onChange} maxLength={max} multiline placeholder={placeholder} style={styles.editor} />
      <Text style={styles.counter}>
        {value.length}/{max}
      </Text>
    </View>
  )
}

interface SearchFieldProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
}

/** A busca no topo de uma lista, com o X para limpar. */
export function SearchField({ value, onChange, placeholder }: SearchFieldProps) {
  return (
    <View style={styles.search}>
      <Ionicons name="search" size={18} color={colors.interactiveNormal} />
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={styles.searchInput}
      />
      {value ? <IconButton icon="close-circle" label="Limpar busca" onPress={() => onChange('')} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderNormal },
  chipOn: { borderColor: colors.textStrong, backgroundColor: colors.bgAccent },
  chipText: { flexShrink: 1, color: colors.textNormal, fontSize: fontSize.sm },
  chipTextOn: { color: colors.textStrong, fontWeight: '600' },
  editor: { minHeight: 104, paddingVertical: spacing.sm, textAlignVertical: 'top' },
  counter: { alignSelf: 'flex-end', color: colors.textMuted, fontSize: fontSize.xs },
  search: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: spacing.lg, marginVertical: spacing.xs, paddingLeft: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  searchInput: { flex: 1, minHeight: MIN_TOUCH, color: colors.textNormal, fontSize: fontSize.md }
})
