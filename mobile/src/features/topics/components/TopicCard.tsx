import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { useNow } from '../../disappearing/hooks/useNow'
import type { MessageTopic } from '../../chat/api/messages'
import { useOpenRoom } from '../hooks/useOpenRoom'
import { activityLabel, messageCountLabel } from '../lib/topicTexts'

/** Embaixo da mensagem que abriu um tópico: nome, quantas mensagens e a última atividade; tocar abre. */
export function TopicCard({ topic }: { topic: MessageTopic }) {
  const now = useNow(30_000)
  const { openTopic } = useOpenRoom()
  const detail = `${messageCountLabel(topic.message_count)} · ${activityLabel(topic.last_activity_at, now)}`
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Tópico ${topic.name}, ${detail}`}
      onPress={() => openTopic(topic)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <Ionicons name={topic.locked ? 'lock-closed-outline' : 'chatbubbles-outline'} size={18} color={colors.interactiveNormal} />
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={1}>
          {topic.name}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.interactiveMuted} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    minHeight: MIN_TOUCH,
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgSurface
  },
  pressed: { backgroundColor: colors.bgAccent },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  detail: { color: colors.textMuted, fontSize: fontSize.xs }
})
