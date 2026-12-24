import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { legible } from '../../../shared/theme/legible'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { LevelPill } from '../../levels/components/LevelBadge'
import type { MyServerRank, ServerRanking, ServerRankingEntry } from '../api/serverRanking'
import { formatXp, positionLabel } from '../lib/ranking'
import { canAskToJoin, HIDDEN_SERVER_NAME, membersText, mineText, podiumOrder, serverEntryKey, splitServerRanking, type ServerPodiumSlot } from '../lib/serverRanking'
import { Retry } from './PeopleRankingList'

const PLACE = {
  1: { icon: 72, step: 96, color: '#fcd34d' },
  2: { icon: 56, step: 64, color: '#cbd5e1' },
  3: { icon: 56, step: 48, color: '#fb923c' }
} as const

/** Ícone do servidor; oculto vira um olho riscado. */
export function ServerRankIcon({ entry, size }: { entry: Pick<ServerRankingEntry, 'hidden' | 'name' | 'icon_url'>; size: number }) {
  if (entry.hidden) {
    return (
      <View style={[styles.hiddenIcon, { width: size, height: size, borderRadius: size * 0.3 }]}>
        <Ionicons name="eye-off-outline" size={size / 2} color={colors.textMuted} />
      </View>
    )
  }
  return <Avatar name={entry.name} uri={entry.icon_url} size={size} square />
}

export function ServerName({ entry, style }: { entry: Pick<ServerRankingEntry, 'hidden' | 'name'>; style: object }) {
  return (
    <Text numberOfLines={1} style={[style, entry.hidden ? styles.hiddenName : styles.name]}>
      {entry.hidden ? HIDDEN_SERVER_NAME : entry.name}
    </Text>
  )
}

type OnOpen = ((entry: ServerRankingEntry) => void) | undefined

/** Servidor visível de que não sou membro vira botão (abre o pedido de entrada); o resto, só leitura. */
function Tappable({ entry, label, onOpen, style, children }: { entry: ServerRankingEntry; label: string; onOpen: OnOpen; style: StyleProp<ViewStyle>; children: ReactNode }) {
  if (!onOpen || !canAskToJoin(entry)) {
    return (
      <View accessible accessibilityLabel={label} style={style}>
        {children}
      </View>
    )
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onOpen(entry)} style={({ pressed }) => [style, pressed && styles.pressed]}>
      {children}
    </Pressable>
  )
}

const placeLabel = (e: ServerRankingEntry, place: number): string => `${e.hidden ? HIDDEN_SERVER_NAME : e.name}, ${place}º lugar`

function Podium({ slot, onOpen }: { slot: ServerPodiumSlot; onOpen: OnOpen }) {
  const { entry, place } = slot
  const look = PLACE[place]
  return (
    <Tappable entry={entry} label={placeLabel(entry, place)} onOpen={onOpen} style={styles.podiumItem}>
      <View style={styles.podiumTop}>
        <ServerRankIcon entry={entry} size={look.icon} />
        <ServerName entry={entry} style={styles.podiumName} />
        <LevelPill level={entry.level} size="md" />
        <Text style={styles.xp}>{formatXp(entry.xp)}</Text>
        <Text style={styles.xp}>{membersText(entry.member_count)}</Text>
      </View>
      <View style={[styles.step, { height: look.step }]}>
        <Text style={[styles.stepText, { color: legible(look.color) }]}>{positionLabel(place)}</Text>
      </View>
    </Tappable>
  )
}

function Row({ entry, onOpen }: { entry: ServerRankingEntry; onOpen: OnOpen }) {
  return (
    <Tappable entry={entry} label={placeLabel(entry, entry.position)} onOpen={onOpen} style={[styles.row, entry.is_member && styles.rowMine]}>
      <Text style={styles.position}>{positionLabel(entry.position)}</Text>
      <ServerRankIcon entry={entry} size={36} />
      <View style={styles.rowTexts}>
        <ServerName entry={entry} style={styles.rowName} />
        <Text style={styles.xp}>{membersText(entry.member_count)}</Text>
      </View>
      <Text style={styles.xp}>{formatXp(entry.xp)}</Text>
      <View>
        <LevelPill level={entry.level} size="md" />
      </View>
    </Tappable>
  )
}

/** Pé da aba: a posição de cada servidor meu que entra no rank. */
function MyServersBar({ mine }: { mine: MyServerRank[] }) {
  if (mine.length === 0) return null
  return (
    <View accessibilityRole="summary" style={styles.myBar}>
      <Text style={styles.myTitle}>Seus servidores</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.myList}>
        {mine.map((m) => (
          <View key={m.server_id} style={styles.myChip}>
            <Avatar name={m.name} uri={m.icon_url} size={20} square />
            <Text style={styles.myText}>{mineText(m)}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  )
}

interface Props {
  ranking: ServerRanking | null
  loading: boolean
  error: string | null
  onRetry: () => void
  /** Tocar num servidor visível de que não sou membro (pedido de entrada). */
  onOpen?: (entry: ServerRankingEntry) => void
}

function Body({ ranking, onOpen }: { ranking: ServerRanking; onOpen: OnOpen }) {
  const { podium, rest } = splitServerRanking(ranking.entries)
  return (
    <>
      <View accessibilityLabel="Pódio" style={styles.podium}>
        {podiumOrder(podium).map((slot) => (
          <Podium key={serverEntryKey(slot.entry)} slot={slot} onOpen={onOpen} />
        ))}
      </View>
      <View accessibilityLabel="Classificação">
        {rest.map((entry) => (
          <Row key={serverEntryKey(entry)} entry={entry} onOpen={onOpen} />
        ))}
      </View>
    </>
  )
}

/** O conteúdo rolável da aba Servidores em cada estado. */
export function ServerRankingContent({ ranking, loading, error, onRetry, onOpen }: Props) {
  if (loading) return <ActivityIndicator testID="server-ranking-loading" color={colors.brand} />
  if (!ranking) return <Retry message={error ?? 'Não foi possível carregar o rank de servidores.'} onRetry={onRetry} />
  if (ranking.entries.length === 0) return <Text style={styles.empty}>Nenhum servidor no rank ainda.</Text>
  return (
    <>
      {error ? <Retry message={error} onRetry={onRetry} /> : null}
      <Body ranking={ranking} onOpen={onOpen} />
    </>
  )
}

export function ServerRankingFooter({ ranking }: { ranking: ServerRanking | null }) {
  return ranking ? <MyServersBar mine={ranking.mine} /> : null
}

const styles = StyleSheet.create({
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  podiumItem: { flex: 1, minWidth: 0, justifyContent: 'flex-end' },
  podiumTop: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.sm },
  podiumName: { fontSize: fontSize.sm, fontWeight: '600', maxWidth: '100%' },
  name: { color: colors.textStrong },
  hiddenName: { color: colors.textSecondary, fontStyle: 'italic' },
  hiddenIcon: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgAccent },
  xp: { color: colors.textMuted, fontSize: fontSize.xs },
  step: { alignItems: 'center', justifyContent: 'center', borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: veil(0.05) },
  stepText: { fontSize: fontSize.xl, fontWeight: '900' },
  row: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md },
  pressed: { opacity: 0.7 },
  rowMine: { backgroundColor: 'rgba(139,92,246,0.1)' },
  position: { width: 40, textAlign: 'right', color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '700' },
  rowTexts: { flex: 1, minWidth: 0 },
  rowName: { fontSize: fontSize.sm, fontWeight: '600' },
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  myBar: { gap: spacing.xs, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle, backgroundColor: colors.bgSecondary },
  myTitle: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' },
  myList: { gap: spacing.sm },
  myChip: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: 4, paddingLeft: 4, paddingRight: spacing.md, borderRadius: 999, backgroundColor: veil(0.05) },
  myText: { color: colors.textStrong, fontSize: fontSize.sm }
})
