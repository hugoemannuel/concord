import { StyleSheet, View, type TextInputProps } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { Input } from '../../../../shared/ui/Input'
import { FieldNotes } from './FieldNotes'

interface TextFieldProps extends Omit<TextInputProps, 'onChange' | 'value' | 'style'> {
  label: string
  value: string
  hint?: string
  error?: string
  onChange: (value: string) => void
}

/** Campo de uma linha, com erro e ajuda. */
export function TextField({ label, value, hint, error, onChange, ...props }: TextFieldProps) {
  return (
    <View style={styles.field}>
      <Input {...props} label={label} value={value} error={error} onChangeText={onChange} />
      <FieldNotes hint={hint} />
    </View>
  )
}

const styles = StyleSheet.create({ field: { gap: spacing.xs } })
