import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'

/** O erro e a ajuda embaixo de um campo. */
export function FieldNotes({ error, hint }: { error?: string; hint?: string }) {
  return (
    <>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </>
  )
}

const styles = StyleSheet.create({
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
