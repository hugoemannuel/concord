import { Pressable, StyleSheet, Text, View } from 'react-native'
import { agoLabel } from '../../../shared/lib/agoLabel'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { ConductHistory } from '../../conduta/components/ConductHistory'
import type { PendingJoinRequest } from '../api/joinRequests'
import { requesterName } from '../lib/joinRequestDecisions'

interface Props {
  serverId: string
  request: PendingJoinRequest
  busy: boolean
  now: number
  onAccept: () => void
  onRefuse: () => void
  onOpenProfile: () => void
}

/**
 * Um pedido pendente: quem pediu, há quanto tempo, o histórico de má conduta (antes
 * dos botões, para ser lido antes de decidir) e Recusar / Aceitar embaixo (cabe em 360 px).
 */
export function JoinRequestRow({ serverId, request, busy, now, onAccept, onRefuse, onOpenProfile }: Props) {
  const name = requesterName(request)
  const records = request.conduct_records ?? 0
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Ver perfil de ${name}`} onPress={onOpenProfile} style={styles.who}>
        <Avatar name={name} uri={request.avatar_url} size={36} />
        <View style={styles.texts}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {`@${request.username} · pediu ${agoLabel(request.created_at, now)}`}
          </Text>
        </View>
      </Pressable>
      {records > 0 ? <ConductHistory serverId={serverId} requestId={request.id} count={records} /> : null}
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
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1, borderRadius: radius.md }
})
