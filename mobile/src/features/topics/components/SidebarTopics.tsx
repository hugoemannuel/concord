import { Ionicons } from '@expo/vector-icons'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { UnreadDot } from '../../chat/components/UnreadBadge'
import { useNow } from '../../disappearing/hooks/useNow'
import type { Channel } from '../../servers/api/channels'
import type { Topic } from '../api/topics'
import { useOpenRoom } from '../hooks/useOpenRoom'
import { sidebarTopics } from '../lib/topicList'
import { useTopicsStore } from '../store/topicsStore'

interface SidebarTopicsProps {
  channel: Channel
  unread: Record<string, number>
  isMuted: (roomId: string) => boolean
}

function TopicRow({ topic, isPost, unread, muted, onPress }: { topic: Topic; isPost: boolean; unread: boolean; muted: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${isPost ? 'Post' : 'Tópico'} ${topic.name}${muted ? ', silenciado' : ''}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, muted && styles.muted, pressed && styles.pressed]}
    >
      <Ionicons name={topic.locked ? 'lock-closed-outline' : 'chatbubbles-outline'} size={14} color={colors.interactiveNormal} />
      <Text style={[styles.name, unread && styles.nameUnread]} numberOfLines={1}>
        {topic.name}
      </Text>
      {unread && !muted ? <UnreadDot /> : null}
    </Pressable>
  )
}

/** Os tópicos ativos embaixo do canal na lista de canais (no fórum, só os posts que eu sigo). */
export function SidebarTopics({ channel, unread, isMuted }: SidebarTopicsProps) {
  const byId = useTopicsStore((s) => s.byId)
  const now = useNow(30_000)
  const { openTopic } = useOpenRoom()
  const [expanded, setExpanded] = useState(false)
  const { shown, hidden } = useMemo(() => sidebarTopics(byId, channel, unread, now), [byId, channel, unread, now])
  if (shown.length === 0) return null
  const isPost = channel.type === 'forum'
  const rows = expanded ? [...shown, ...hidden] : shown
  return (
    <View style={styles.list}>
      {rows.map((topic) => (
        <TopicRow key={topic.id} topic={topic} isPost={isPost} unread={(unread[topic.id] ?? 0) > 0} muted={isMuted(topic.id)} onPress={() => openTopic(topic)} />
      ))}
      {hidden.length > 0 ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <Text style={styles.more}>{expanded ? 'Mostrar menos' : `Mais ${hidden.length} ${isPost ? 'posts' : 'tópicos'}`}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  // Recuado sob o nome do canal, com a linha que liga os tópicos a ele.
  list: { marginLeft: spacing.lg + 2, paddingLeft: spacing.sm, borderLeftWidth: 1, borderLeftColor: colors.borderNormal },
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  muted: { opacity: 0.5 },
  name: { flexShrink: 1, color: colors.textSecondary, fontSize: fontSize.sm },
  nameUnread: { color: colors.textStrong, fontWeight: '700' },
  more: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' }
})
