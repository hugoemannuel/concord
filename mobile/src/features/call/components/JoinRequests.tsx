import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { useCanLockCall } from '../hooks/useCanLockCall'
import { KNOCK_COPY } from '../lib/knockCopy'
import { respondToKnock } from '../lib/knockFlow'
import { useKnockStore } from '../store/knockStore'

/** Quem bate na porta da sala trancada em que estou: um cartão por pessoa, com Aceitar e Recusar. */
export function JoinRequests() {
  const requests = useKnockStore((s) => s.requests)
  const canLock = useCanLockCall()
  if (!canLock || requests.length === 0) return null
  return (
    <View style={styles.list}>
      {requests.map((user) => {
        const name = user.display_name || user.username
        return (
          <View key={user.id} accessibilityLabel={KNOCK_COPY.wantsIn(name)} style={styles.card}>
            <Avatar name={name} uri={user.avatar_url} size={32} />
            <Text style={styles.text} numberOfLines={2}>
              {KNOCK_COPY.wantsIn(name)}
            </Text>
            <View style={styles.actions}>
              <Button title={KNOCK_COPY.decline} variant="secondary" onPress={() => respondToKnock(user.id, false)} />
              <Button title={KNOCK_COPY.accept} onPress={() => respondToKnock(user.id, true)} />
            </View>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm, paddingHorizontal: spacing.md },
  card: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  text: { flex: 1, minWidth: 140, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: spacing.sm }
})
