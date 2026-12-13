import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { JoinActionView } from '../lib/joinStatus'

interface Props {
  view: JoinActionView | null
  busy: boolean
  onRequest: () => void
  onCancel: () => void
}

/** Rodapé do pedido de entrada (como o do perfil do servidor no desktop). */
export function JoinRequestFooter({ view, busy, onRequest, onCancel }: Props) {
  if (!view) return null
  if (view.kind === 'request') {
    return <Button title="Pedir para entrar" variant="contrast" loading={busy} onPress={onRequest} />
  }
  if (view.kind === 'declined') return <Text style={styles.declined}>{view.text}</Text>
  return (
    <View style={styles.pending}>
      <View style={styles.sent}>
        <Ionicons name="time-outline" size={18} color={colors.textPositive} />
        <Text style={styles.sentText}>Pedido enviado</Text>
      </View>
      <Button title="Cancelar pedido" variant="secondary" loading={busy} onPress={onCancel} />
    </View>
  )
}

const styles = StyleSheet.create({
  declined: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  pending: { gap: spacing.md },
  sent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  sentText: { color: colors.textPositive, fontSize: fontSize.sm, fontWeight: '600' }
})
