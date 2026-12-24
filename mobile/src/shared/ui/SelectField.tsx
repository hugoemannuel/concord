import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../theme/tokens'
import { ModalSheet } from './ModalSheet'

export interface SelectOption {
  value: string
  label: string
}

interface SelectFieldProps {
  label: string
  options: readonly SelectOption[]
  /** null: nada escolhido (mostra o placeholder). */
  value: string | null
  placeholder?: string
  onChange: (value: string) => void
  disabled?: boolean
  /** Sem o título por cima (quando o bloco já tem um). */
  hideLabel?: boolean
}

/** A lista que abre (o <select> do desktop): o campo mostra a escolha e abre uma folha com as opções. */
export function SelectField({ label, options, value, placeholder = '', onChange, disabled = false, hideLabel = false }: SelectFieldProps) {
  const [open, setOpen] = useState(false)
  const current = options.find((o) => o.value === value)?.label ?? placeholder
  const pick = (next: string): void => {
    setOpen(false)
    onChange(next)
  }
  return (
    <View style={styles.field}>
      {hideLabel ? null : <Text style={styles.label}>{label}</Text>}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current}`}
        accessibilityState={{ disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.box, pressed && styles.pressed, disabled && styles.disabled]}
      >
        <Text numberOfLines={1} style={[styles.value, value === null && styles.placeholder]}>
          {current}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.interactiveNormal} />
      </Pressable>
      {open ? (
        <ModalSheet title={label} onClose={() => setOpen(false)}>
          <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.list}>
            {options.map((o) => (
              <Pressable key={o.value} accessibilityRole="radio" accessibilityLabel={o.label} accessibilityState={{ checked: o.value === value }} onPress={() => pick(o.value)} style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
                <Text style={styles.value}>{o.label}</Text>
                {o.value === value ? <Ionicons name="checkmark" size={18} color={colors.textStrong} /> : null}
              </Pressable>
            ))}
          </View>
        </ModalSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  box: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  value: { flex: 1, color: colors.textNormal, fontSize: fontSize.md },
  placeholder: { color: colors.textMuted },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  list: { borderRadius: radius.md, backgroundColor: colors.bgInput, overflow: 'hidden' },
  option: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md }
})
