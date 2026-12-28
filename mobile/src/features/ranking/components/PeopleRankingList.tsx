import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { Nameplate } from '../../../shared/ui/Nameplate'
import { LevelPill } from '../../levels/components/LevelBadge'
import { StyledName } from '../../profile/components/name/StyledName'
import { HIDDEN_PERSON_NAME } from '../../rankprivacy/lib/rankPrivacy'
import type { MyRank, Ranking, RankingEntry } from '../api/ranking'
import { formatXp, myPositionText, plateOf, podiumSlots, positionLabel, splitRanking, type PodiumSlot } from '../lib/ranking'
import { PodiumStep } from './PodiumStep'
import { RowXp } from './RowXp'

// Por colocação: tamanho do avatar, altura do degrau e cor do destaque (iguais às do desktop).
const PLACE = {
  1: { avatar: 72, step: 96, color: '#fcd34d' },
  2: { avatar: 56, step: 64, color: '#cbd5e1' },
  3: { avatar: 56, step: 48, color: '#fb923c' }
} as const

const nameOf = (e: RankingEntry): string => (e.hidden ? HIDDEN_PERSON_NAME : e.display_name || e.username)

/** Toque que abre o perfil; a Pessoa oculta não abre nada (só é lida pelo leitor de tela). */
function PersonTap({ entry, label, style, onOpenProfile, children }: { entry: RankingEntry; label: string; style: StyleProp<ViewStyle>; onOpenProfile: (id: string) => void; children: ReactNode }) {
  if (entry.hidden) {
    return (
      <View accessible accessibilityLabel={label} style={style}>
        {children}
      </View>
    )
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onOpenProfile(entry.user_id)} style={style}>
      {children}
    </Pressable>
  )
}

function PersonAvatar({ entry, size }: { entry: RankingEntry; size: number }) {
  if (entry.hidden) {
    return (
      <View style={[styles.hiddenAvatar, { width: size, height: size, borderRadius: size / 2 }]}>
        <Ionicons name="eye-off-outline" size={size * 0.45} color={colors.textMuted} />
      </View>
    )
  }
  return <Avatar name={nameOf(entry)} uri={entry.avatar_url} size={size} decorationUrl={entry.avatar_decoration_url} />
}

/** O nome com o estilo da pessoa; quem escondeu o perfil aparece sem estilo. */
function EntryName({ entry, style }: { entry: RankingEntry; style: StyleProp<TextStyle> }) {
  return <StyledName name={nameOf(entry)} userId={entry.user_id} nameStyle={entry.hidden ? null : entry.name_style} style={[style, entry.hidden && styles.hiddenName]} />
}

function Podium({ slot, onOpenProfile }: { slot: PodiumSlot; onOpenProfile: (id: string) => void }) {
  const { entry, place } = slot
  const look = PLACE[place]
  const plate = plateOf(entry)
  return (
    <View style={styles.podiumItem}>
      <PersonTap entry={entry} label={`${nameOf(entry)}, ${place}º lugar`} onOpenProfile={onOpenProfile} style={styles.podiumTap}>
        <View style={[styles.ring, { borderColor: look.color }]}>
          <PersonAvatar entry={entry} size={look.avatar} />
        </View>
        <EntryName entry={entry} style={styles.podiumName} />
        <LevelPill level={entry.level} size="md" />
        <Text style={styles.xp}>{formatXp(entry.xp)}</Text>
      </PersonTap>
      <PodiumStep place={place} height={look.step} color={look.color} plate={plate ? <Nameplate url={plate} /> : null} />
    </View>
  )
}

function Row({ entry, isMe, onOpenProfile }: { entry: RankingEntry; isMe: boolean; onOpenProfile: (id: string) => void }) {
  const plate = plateOf(entry)
  return (
    <PersonTap entry={entry} label={`${positionLabel(entry.position)} ${nameOf(entry)}`} onOpenProfile={onOpenProfile} style={[styles.row, isMe && styles.rowMe, isMe && plate !== null && styles.rowMePlate]}>
      <Nameplate url={plate} fade={colors.bgPrimary} />
      <Text style={styles.position}>{positionLabel(entry.position)}</Text>
      <PersonAvatar entry={entry} size={36} />
      <EntryName entry={entry} style={styles.rowName} />
      <RowXp xp={entry.xp} onPlate={plate !== null} />
      {/* O selo se alinha ao topo sozinho (alignSelf): a caixa o centraliza na linha. */}
      <View>
        <LevelPill level={entry.level} size="md" />
      </View>
    </PersonTap>
  )
}

function Body({ ranking, onOpenProfile }: { ranking: Ranking; onOpenProfile: (id: string) => void }) {
  const { podium, rest } = splitRanking(ranking.entries)
  return (
    <>
      <View accessibilityLabel="Pódio" style={styles.podium}>
        {podiumSlots(podium).map((slot) => (
          <Podium key={slot.entry.position} slot={slot} onOpenProfile={onOpenProfile} />
        ))}
      </View>
      <View accessibilityLabel="Classificação">
        {rest.map((entry) => (
          <Row key={entry.position} entry={entry} isMe={entry.position === ranking.me?.position} onOpenProfile={onOpenProfile} />
        ))}
      </View>
    </>
  )
}

/** Faixa fixa no pé: "Sua posição: #N", mesmo fora do top 100. */
export function MyRankBar({ me }: { me: MyRank | null }) {
  return (
    <View accessibilityRole="summary" style={styles.myBar}>
      <Text numberOfLines={1} style={styles.myText}>
        {myPositionText(me)}
      </Text>
      {me ? (
        <View style={styles.myRight}>
          <Text style={styles.xp}>{formatXp(me.xp)}</Text>
          <LevelPill level={me.level} size="md" />
        </View>
      ) : null}
    </View>
  )
}

interface ContentProps {
  ranking: Ranking | null
  loading: boolean
  error: string | null
  onRetry: () => void
  onOpenProfile: (userId: string) => void
}

export function Retry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.errorRow}>
      <Text accessibilityRole="alert" style={styles.error}>
        {message}
      </Text>
      <Button title="Tentar de novo" variant="secondary" onPress={onRetry} />
    </View>
  )
}

/** O que a lista mostra em cada estado: carregando, erro sem dados, vazio ou o ranking (com erro por cima, se recarregou mal). */
export function PeopleRankingContent({ ranking, loading, error, onRetry, onOpenProfile }: ContentProps) {
  if (loading) return <ActivityIndicator testID="ranking-loading" color={colors.brand} />
  if (!ranking) return <Retry message={error ?? 'Não foi possível carregar o ranking.'} onRetry={onRetry} />
  if (ranking.entries.length === 0) return <Text style={styles.empty}>Ninguém no ranking ainda. Entre numa call e seja o primeiro!</Text>
  return (
    <>
      {error ? <Retry message={error} onRetry={onRetry} /> : null}
      <Body ranking={ranking} onOpenProfile={onOpenProfile} />
    </>
  )
}

const styles = StyleSheet.create({
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  podiumItem: { flex: 1, minWidth: 0, justifyContent: 'flex-end' },
  podiumTap: { minHeight: MIN_TOUCH, alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.sm },
  ring: { borderRadius: 999, borderWidth: 2, padding: 2 },
  podiumName: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600', maxWidth: '100%' },
  xp: { color: colors.textMuted, fontSize: fontSize.xs },
  row: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, overflow: 'hidden' },
  rowMe: { backgroundColor: 'rgba(139,92,246,0.1)' },
  // A faixa cobre o fundo da minha linha: o contorno mantém o destaque.
  rowMePlate: { borderWidth: 1, borderColor: colors.brand },
  position: { width: 40, textAlign: 'right', color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '700' },
  rowName: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  errorRow: { gap: spacing.md, alignItems: 'flex-start' },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  myBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle, backgroundColor: colors.bgSecondary },
  myText: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  myRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hiddenAvatar: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgAccent },
  hiddenName: { color: colors.textSecondary, fontStyle: 'italic' }
})
