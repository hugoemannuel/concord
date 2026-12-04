import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useCastigoLive } from '../hooks/useCastigoLive'
import { useCastigoNames } from '../hooks/useCastigoNames'
import { useCastigoVote } from '../hooks/useCastigoVote'
import { useMyCastigo } from '../hooks/useMyCastigo'
import type { BallotState, CastigoVote } from '../lib/castigo'
import { CASTIGO_COPY, clockTime, effectsSummary, voteSummary } from '../lib/castigoCopy'

function ballotNote(ballot: BallotState, isTarget: boolean): string {
  if (isTarget) return CASTIGO_COPY.isTarget
  return ballot === 'not_voter' ? CASTIGO_COPY.notVoter : CASTIGO_COPY.voted
}

function VoteCard({ serverId, callId }: { serverId: string; callId: string }) {
  const state = useCastigoVote(callId)
  const nameOf = useCastigoNames(serverId)
  const vote: CastigoVote | null = state.vote
  if (!vote) return null
  const target = nameOf(vote.target_id)
  const open = vote.status === 'open'
  const subtitle = open ? CASTIGO_COPY.voteBy(nameOf(vote.initiator_id)) : vote.status === 'passed' ? CASTIGO_COPY.votePassed(target) : CASTIGO_COPY.voteFailed
  return (
    <View accessibilityRole="alert" style={styles.card}>
      <View style={styles.head}>
        <Ionicons name="time-outline" size={18} color={colors.textWarning} />
        <View style={styles.texts}>
          <Text style={styles.title}>{CASTIGO_COPY.voteTitle(target)}</Text>
          <Text style={styles.sub}>{subtitle}</Text>
          <Text style={styles.sub}>{voteSummary(vote)}</Text>
        </View>
      </View>
      <View style={styles.foot}>
        <Text style={styles.count}>{CASTIGO_COPY.voteCount(vote.yes.length, vote.needed)}</Text>
        {open && state.ballot === 'can_vote' ? (
          <View style={styles.buttons}>
            <Button title={CASTIGO_COPY.voteNo} variant="secondary" onPress={() => void state.cast(false)} disabled={state.busy} />
            <Button title={CASTIGO_COPY.voteYes} variant="danger" onPress={() => void state.cast(true)} disabled={state.busy} />
          </View>
        ) : (
          <Text style={styles.sub}>{ballotNote(state.ballot, state.isTarget)}</Text>
        )}
      </View>
    </View>
  )
}

function SelfNotice({ serverId }: { serverId: string }) {
  const mine = useMyCastigo(serverId)
  if (!mine) return null
  return (
    <View accessibilityRole="alert" style={[styles.card, styles.self]}>
      <View style={styles.head}>
        <Ionicons name="time-outline" size={18} color={colors.textDanger} />
        <View style={styles.texts}>
          <Text style={styles.title}>{CASTIGO_COPY.selfTitle}</Text>
          <Text style={styles.sub}>
            {effectsSummary(mine.effects)} · {CASTIGO_COPY.endsAt(clockTime(mine.endsAt))}
          </Text>
        </View>
      </View>
    </View>
  )
}

/** O castigo na tela da call de um servidor: carrega e acompanha, mostra a votação aberta e o meu castigo. */
export function CastigoCallLayer({ serverId, callId }: { serverId: string; callId: string | null }) {
  useCastigoLive(serverId, callId)
  return (
    <>
      <SelfNotice serverId={serverId} />
      {callId ? <VoteCard serverId={serverId} callId={callId} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, marginHorizontal: spacing.md, marginBottom: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(252,181,41,0.35)', backgroundColor: colors.bgFloating },
  self: { borderColor: 'rgba(255,160,155,0.35)' },
  head: { flexDirection: 'row', gap: spacing.sm },
  texts: { flex: 1, gap: 2 },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: fontSize.xs },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap' },
  count: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '600', fontVariant: ['tabular-nums'] },
  buttons: { flexDirection: 'row', gap: spacing.sm }
})
