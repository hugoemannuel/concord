import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { filledCount, freeLabel, freeSeats, seatsOf, type Viewer } from '../lib/matches'
import { DuelSides } from './DuelSides'
import { MatchAction } from './MatchAction'
import { MatchMeta } from './MatchMeta'
import { SeatDots } from './SeatDots'

/** Cartão do painel: vagas (completar o time) ou duelo (servidor contra servidor). */
export function MatchCard({ match, viewer, actions, onOpen }: { match: MatchView; viewer: Viewer; actions: MatchActions; onOpen: () => void }) {
  const vagas = match.kind === 'vagas'
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="link" accessibilityLabel={`Abrir a partida de ${match.game}`} onPress={onOpen} style={styles.head}>
        {vagas ? <Avatar name={match.server.name} uri={match.server.icon_url} size={40} square /> : null}
        <View style={styles.titles}>
          <Text numberOfLines={1} style={styles.game}>
            {match.game}
          </Text>
          <Text numberOfLines={1} style={styles.by}>
            {vagas ? `por ${match.server.name}` : `${match.team_size} contra ${match.team_size}`}
          </Text>
        </View>
      </Pressable>
      {vagas ? null : <DuelSides a={match.server} b={match.challenger} />}
      <MatchMeta startsAt={match.starts_at} extra={vagas ? freeLabel(freeSeats(match)) : `${filledCount(match)} de ${match.team_size * 2} confirmados`} />
      {vagas ? <SeatDots seats={seatsOf(match, 'a')} /> : null}
      {match.note ? <Text style={styles.note}>{match.note}</Text> : null}
      <MatchAction match={match} viewer={viewer} actions={actions} onOpen={onOpen} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  titles: { flex: 1, minWidth: 0 },
  game: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  by: { color: colors.textMuted, fontSize: fontSize.xs },
  note: { color: colors.textSecondary, fontSize: fontSize.sm }
})
