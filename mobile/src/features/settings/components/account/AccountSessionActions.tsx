import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { DeleteAccountSheet } from './DeleteAccountSheet'
import { LogoutAllSheet } from './LogoutAllSheet'

function ActionRow({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  return (
    <View style={styles.row}>
      <Text style={styles.text}>{text}</Text>
      <Button title={action} variant="danger" onPress={onPress} />
    </View>
  )
}

/** Minha conta → o fim da página: encerrar as sessões e excluir a conta (como no desktop). */
export function AccountSessionActions() {
  const [dialog, setDialog] = useState<'logout-all' | 'delete' | null>(null)
  const close = (): void => setDialog(null)
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        Sessões e remoção de conta
      </Text>
      <View style={styles.rows}>
        <ActionRow text="Saia da conta em todos os aparelhos e navegadores, inclusive este." action="Sair de todos os dispositivos" onPress={() => setDialog('logout-all')} />
        <ActionRow text="Excluir a conta apaga os seus dados de vez. Não dá para desfazer." action="Excluir conta" onPress={() => setDialog('delete')} />
      </View>
      {dialog === 'logout-all' ? <LogoutAllSheet onClose={close} /> : null}
      {dialog === 'delete' ? <DeleteAccountSheet onClose={close} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  heading: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  rows: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  row: { gap: spacing.md, padding: spacing.lg },
  text: { color: colors.textSecondary, fontSize: fontSize.sm }
})
