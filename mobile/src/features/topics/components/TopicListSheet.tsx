import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { UnreadDot } from '../../chat/components/UnreadBadge'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useNow } from '../../disappearing/hooks/useNow'
import type { Topic, TopicStatus } from '../api/topics'
import { useTopicList } from '../hooks/useTopicList'
import { activityLabel, messageCountLabel } from '../lib/topicTexts'

const TABS: { status: TopicStatus; label: string; empty: string }[] = [
  { status: 'active', label: 'Ativos', empty: 'Nenhum tópico ativo neste canal.' },
  { status: 'archived', label: 'Arquivados', empty: 'Nenhum tópico arquivado neste canal.' }
]

function Tabs({ value, onChange }: { value: TopicStatus; onChange: (status: TopicStatus) => void }) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {TABS.map(({ status, label }) => (
        <Pressable key={status} accessibilityRole="tab" accessibilityState={{ selected: value === status }} onPress={() => onChange(status)} style={[styles.tab, value === status && styles.tabOn]}>
          <Text style={[styles.tabText, value === status && styles.tabTextOn]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  )
}

function Row({ topic, now, onPress }: { topic: Topic; now: number; onPress: () => void }) {
  const unread = useUnreadStore((s) => (s.byChannel[topic.id] ?? 0) > 0)
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={topic.name} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Ionicons name={topic.locked ? 'lock-closed-outline' : 'chatbubbles-outline'} size={20} color={colors.interactiveNormal} />
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={1}>
          {topic.name}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {`${messageCountLabel(topic.message_count)} · ${activityLabel(topic.last_activity_at, now)}`}
        </Text>
      </View>
      {unread ? <UnreadDot /> : null}
    </Pressable>
  )
}

/** O fim da lista: carregando, erro, vazia ou "Carregar mais". */
function Footer({ state, empty, retry, loadMore }: Pick<ReturnType<typeof useTopicList>, 'state' | 'retry' | 'loadMore'> & { empty: string | null }) {
  if (state === 'loading') return <ActivityIndicator accessibilityLabel="Carregando tópicos" color={colors.textMuted} />
  if (state === 'error') {
    return (
      <>
        <Banner message="Não foi possível carregar os tópicos." />
        <Button title="Tentar de novo" variant="secondary" onPress={retry} />
      </>
    )
  }
  if (loadMore) return <Button title="Carregar mais" variant="secondary" onPress={loadMore} />
  return empty ? <Text style={styles.empty}>{empty}</Text> : null
}

interface TopicListSheetProps {
  channelId: string
  /** Quem escreve no canal pode criar um tópico daqui. */
  onCreate?: () => void
  onOpen: (topic: Topic) => void
  onClose: () => void
}

/** Os tópicos do canal: ativos e arquivados, em páginas, e o botão de criar um do zero. */
export function TopicListSheet({ channelId, onCreate, onOpen, onClose }: TopicListSheetProps) {
  const [status, setStatus] = useState<TopicStatus>('active')
  const { topics, ...list } = useTopicList(channelId, status)
  const now = useNow(30_000)
  const empty = topics.length === 0 ? (TABS.find((t) => t.status === status)?.empty ?? null) : null
  return (
    <ModalSheet title="Tópicos" onClose={onClose}>
      <Tabs value={status} onChange={setStatus} />
      <View>
        {topics.map((topic) => (
          <Row key={topic.id} topic={topic} now={now} onPress={() => onOpen(topic)} />
        ))}
      </View>
      <Footer {...list} empty={empty} />
      {onCreate ? <Button title="Criar tópico" onPress={onCreate} /> : null}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: spacing.sm },
  tab: { flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  tabOn: { backgroundColor: colors.bgAccent },
  tabText: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  tabTextOn: { color: colors.textStrong },
  row: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textNormal, fontSize: fontSize.md, fontWeight: '500' },
  detail: { color: colors.textMuted, fontSize: fontSize.xs },
  empty: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center', paddingVertical: spacing.lg }
})
