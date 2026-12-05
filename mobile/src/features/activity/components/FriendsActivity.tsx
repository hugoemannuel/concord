import { Ionicons } from '@expo/vector-icons'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { activeFriends, activityElapsed, type ActiveRow } from '../lib/friendActivity'
import { useActivityStore } from '../store/activityStore'

interface ActivityFriend {
  id: string
  username: string
  display_name: string
  avatar_url?: string | null
}

/** O que vai no cartão: o destaque (jogo ou música) e a linha de baixo. */
function describe(row: ActiveRow<ActivityFriend>, now: number): { title: string; detail: string; spoken: string } {
  if (row.kind === 'game') {
    const elapsed = activityElapsed(row.game.started_at, now)
    return { title: row.game.name, detail: elapsed, spoken: `jogando ${row.game.name}, ${elapsed}` }
  }
  const { title, artist, app } = row.listening
  const song = artist ? `${title} — ${artist}` : title
  return { title: song, detail: `Ouvindo no ${app}`, spoken: `ouvindo ${song} no ${app}` }
}

function ActivityCard({ row, now, onPress }: { row: ActiveRow<ActivityFriend>; now: number; onPress: () => void }) {
  const { title, detail, spoken } = describe(row, now)
  const name = row.friend.display_name
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${spoken}`} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <Avatar name={name} uri={row.friend.avatar_url} size={32} />
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <Ionicons name={row.kind === 'game' ? 'game-controller' : 'musical-notes'} size={22} color={colors.textBrand} />
    </Pressable>
  )
}

/** "Atividade — N" da aba Online: quem está jogando e, depois, quem está ouvindo música. */
export function FriendsActivity<F extends ActivityFriend>({ friends, onOpenFriend }: { friends: F[]; onOpenFriend: (friend: F) => void }) {
  const byUser = useActivityStore((s) => s.byUser)
  const [now] = useState(() => Date.now())
  const ids = friends.map((f) => f.id).join(',')

  useEffect(() => {
    if (!ids) return
    const load = (): void => void useActivityStore.getState().load(ids.split(','))
    load()
    // Com a conexão caída os avisos se perdem: ao voltar, relê.
    return onRealtimeReconnect(load)
  }, [ids])
  useEffect(() => onWsEvent((event) => useActivityStore.getState().applyWsEvent(event)), [])

  const rows = useMemo(() => activeFriends(friends, byUser), [friends, byUser])
  if (rows.length === 0) return null
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.header}>
        Atividade — {rows.length}
      </Text>
      {rows.map((row) => (
        <ActivityCard key={row.friend.id} row={row} now={now} onPress={() => onOpenFriend(row.friend as F)} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm, padding: spacing.md },
  header: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  pressed: { opacity: 0.75 },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  detail: { color: colors.textMuted, fontSize: fontSize.xs }
})
