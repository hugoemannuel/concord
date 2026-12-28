import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../theme/tokens'
import { Button } from './Button'
import { useUnsavedMark } from './UnsavedGuard'

interface UnsavedBarProps {
  saving: boolean
  /** O que falta para poder salvar (null = pode). */
  problem?: string | null
  onReset: () => void
  onSave: () => void
}

/** "Você tem alterações não salvas", com Redefinir e Salvar. */
export function UnsavedBar({ saving, problem = null, onReset, onSave }: UnsavedBarProps) {
  useUnsavedMark()
  return (
    <View style={styles.bar}>
      <Text style={styles.text}>Você tem alterações não salvas</Text>
      {problem ? (
        <Text accessibilityRole="alert" style={styles.problem}>
          {problem}
        </Text>
      ) : null}
      <Button title="Salvar" variant="contrast" loading={saving} disabled={problem !== null} onPress={onSave} />
      <Button title="Redefinir" variant="secondary" disabled={saving} onPress={onReset} />
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgFloating },
  text: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  problem: { color: colors.textDanger, fontSize: fontSize.sm }
})
