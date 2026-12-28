import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../theme/tokens'
import { Button } from './Button'
import { PinToFoot } from './PinnedFoot'
import { useUnsavedMark } from './UnsavedGuard'

interface UnsavedBarProps {
  saving: boolean
  /** O que falta para poder salvar (null = pode). */
  problem?: string | null
  onReset: () => void
  onSave: () => void
}

/** "Você tem alterações não salvas", com Redefinir e Salvar, presa no pé da tela. */
export function UnsavedBar({ saving, problem = null, onReset, onSave }: UnsavedBarProps) {
  useUnsavedMark()
  return (
    <PinToFoot>
      <View style={styles.bar}>
        <Text style={styles.text}>Você tem alterações não salvas</Text>
        {problem ? (
          <Text accessibilityRole="alert" style={styles.problem}>
            {problem}
          </Text>
        ) : null}
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button title="Redefinir" variant="secondary" disabled={saving} onPress={onReset} />
          </View>
          <View style={styles.action}>
            <Button title="Salvar" variant="contrast" loading={saving} disabled={problem !== null} onPress={onSave} />
          </View>
        </View>
      </View>
    </PinToFoot>
  )
}

const styles = StyleSheet.create({
  bar: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderNormal, backgroundColor: colors.bgFloating },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  text: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  problem: { color: colors.textDanger, fontSize: fontSize.sm }
})
