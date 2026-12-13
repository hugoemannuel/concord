import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import type { PendingJoinRequest } from '../api/joinRequests'
import { requesterName } from '../lib/joinRequestDecisions'
import { requestedAgo } from '../lib/requestedAgo'

interface Props {
  request: PendingJoinRequest
  busy: boolean
  now: number
  onAccept: () => void
  onRefuse: () => void
}

/** Um pedido pendente: quem pediu, há quanto tempo, e Recusar / Aceitar embaixo (cabe em 360 px). */
export function JoinRequestRow({ request, busy, now, onAccept, onRefuse }: Props) {
  const name = requesterName(request)
  return (
    <View style={styles.row}>
      <View style={styles.who}>
        <Avatar name={name} uri={request.avatar_url} size={36} />
        <View style={styles.texts}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {`@${request.username} · pediu ${requestedAgo(request.created_at, now)}`}
          </Text>
        </View>
      </View>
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
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  meta: { color: colors.textMuted, fontSize: fontSize.xs },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1, borderRadius: radius.md }
})
