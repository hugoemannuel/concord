import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { SelectField, type SelectOption } from '../../../../shared/ui/SelectField'
import { FieldNotes } from './FieldNotes'

interface ChoiceFieldProps {
  label: string
  options: readonly SelectOption[]
  value: string | null
  placeholder?: string
  hint?: string
  error?: string
  onChange: (value: string) => void
}

/** Uma escolha entre várias (o <select> do desktop), com erro e ajuda. */
export function ChoiceField({ hint, error, ...props }: ChoiceFieldProps) {
  return (
    <View style={styles.field}>
      <SelectField {...props} />
      <FieldNotes error={error} hint={hint} />
    </View>
  )
}

const styles = StyleSheet.create({ field: { gap: spacing.xs } })
