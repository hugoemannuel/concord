import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'

interface FieldShellProps {
  label: string
  required?: boolean
  help?: string
  error?: string
  children: ReactNode
}

/** Rótulo, "obrigatório", o campo, o erro e a ajuda: a moldura dos campos de modal e de comando. */
export function FieldShell({ label, required, help, error, children }: FieldShellProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}>{'  '}obrigatório</Text> : null}
      </Text>
      {children}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {help ? <Text style={styles.help}>{help}</Text> : null}
    </View>
  )
}

/** O nome do campo para o leitor de tela: o rótulo e, se for o caso, que é obrigatório. */
export const fieldName = (label: string, required?: boolean): string => (required ? `${label}, obrigatório` : label)

export const inputStyles = StyleSheet.create({
  input: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md },
  long: { minHeight: 96, paddingVertical: spacing.sm, textAlignVertical: 'top' },
  wrong: { borderColor: colors.red }
})

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  required: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '400' },
  error: { color: colors.textDanger, fontSize: fontSize.xs },
  help: { color: colors.textMuted, fontSize: fontSize.xs }
})
