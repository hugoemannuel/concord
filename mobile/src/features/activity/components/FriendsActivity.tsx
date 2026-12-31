import { Ionicons } from '@expo/vector-icons'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { CosmeticLook } from '../../../shared/lib/cosmetics'
import { Avatar } from '../../../shared/ui/Avatar'
import { StyledName } from '../../profile/components/name/StyledName'
import { activeFriends, activityCardText, type ActiveRow } from '../lib/friendActivity'
import { useActivityStore } from '../store/activityStore'

interface ActivityFriend extends CosmeticLook {
  id: string
  username: string
  display_name: string
  avatar_url?: string | null
}

function cardIcon(row: ActiveRow<ActivityFriend>): 'game-controller' | 'code-slash' | 'musical-notes' {
  if (row.kind === 'listening') return 'musical-notes'
  return row.game.kind === 'app' ? 'code-slash' : 'game-controller'
}

function ActivityCard({ row, now, onPress }: { row: ActiveRow<ActivityFriend>; now: number; onPress: () => void }) {
  const { title, detail, spoken } = activityCardText(row, now)
  const name = row.friend.display_name
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${spoken}`} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <Avatar name={name} uri={row.friend.avatar_url} size={32} decorationUrl={row.friend.avatar_decoration_url} />
      <View style={styles.texts}>
        <StyledName name={name} userId={row.friend.id} nameStyle={row.friend.name_style} style={styles.name} />
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <Ionicons name={cardIcon(row)} size={22} color={colors.textBrand} />
    </Pressable>
  )
}

/** "Atividade — N" da aba Online: quem está jogando e, depois, quem está ouvindo música. Quem chama lê a atividade (useActivities). */
export function FriendsActivity<F extends ActivityFriend>({ friends, onOpenFriend }: { friends: F[]; onOpenFriend: (friend: F) => void }) {
  const byUser = useActivityStore((s) => s.byUser)
  const [now] = useState(() => Date.now())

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
