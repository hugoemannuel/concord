import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'

interface AppUpdatePromptProps {
  onAccept: () => void
  onDismiss: () => void
}

/** Versão nova com o app aberto: a pessoa escolhe (ADR 0084). */
export function AppUpdatePrompt({ onAccept, onDismiss }: AppUpdatePromptProps) {
  return (
    <ModalSheet title="Tem versão nova da Salinha" onClose={onDismiss}>
      <Text style={styles.text}>Atualize para receber as correções mais recentes.</Text>
      <View style={styles.actions}>
        <Button title="Agora não" variant="secondary" onPress={onDismiss} />
        <Button title="Atualizar" onPress={onAccept} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textNormal, fontSize: fontSize.md },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: spacing.sm }
})
