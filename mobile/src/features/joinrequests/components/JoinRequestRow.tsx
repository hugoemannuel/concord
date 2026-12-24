import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import type { PendingJoinRequest } from '../api/joinRequests'
import { requesterName } from '../lib/joinRequestDecisions'
import { requestedAgo } from '../lib/requestedAgo'
import { conductWarning } from '../lib/conductWarning'

interface Props {
  request: PendingJoinRequest
  busy: boolean
  now: number
  onAccept: () => void
  onRefuse: () => void
  onOpenProfile: () => void
}

/**
 * Um pedido pendente: quem pediu, há quanto tempo, o aviso de histórico de má
 * conduta (o detalhe fica no app do computador) e Recusar / Aceitar embaixo (cabe em 360 px).
 */
export function JoinRequestRow({ request, busy, now, onAccept, onRefuse, onOpenProfile }: Props) {
  const name = requesterName(request)
  const warning = conductWarning(request.conduct_records)
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Ver perfil de ${name}`} onPress={onOpenProfile} style={styles.who}>
        <Avatar name={name} uri={request.avatar_url} size={36} />
        <View style={styles.texts}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {`@${request.username} · pediu ${requestedAgo(request.created_at, now)}`}
          </Text>
        </View>
      </Pressable>
      {warning && (
        <Text style={styles.warning}>
          {warning}
        </Text>
      )}
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button title="Recusar" label={`Recusar ${name}`} variant="secondary" disabled={busy} onPress={onRefuse} />
        </View>
        <View style={styles.action}>
          <Button title="Aceitar" label={`Aceitar ${name}`} variant="contrast" disabled={busy} onPress={onAccept} />
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { gap: spacing.md, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  who: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  meta: { color: colors.textMuted, fontSize: fontSize.xs },
  warning: {
    color: colors.textWarning,
    backgroundColor: colors.bgAccent,
    borderColor: colors.yellow,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.sm,
    fontSize: fontSize.xs
  },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1, borderRadius: radius.md }
})
