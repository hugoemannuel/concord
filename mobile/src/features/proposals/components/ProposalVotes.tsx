import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { Proposal } from '../api/proposals'
import { timeLeftLabel, yesPercent } from '../lib/proposals'

type Votes = Pick<Proposal, 'yes_votes' | 'no_votes'>

/** A barrinha verde e vermelha de sim e não. */
function VoteTrack({ votes, height }: { votes: Votes; height: number }) {
  const total = votes.yes_votes + votes.no_votes
  const percent = yesPercent(votes)
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${votes.yes_votes} sim e ${votes.no_votes} não`} style={[styles.track, { height }]}>
      <View style={{ width: `${percent}%`, backgroundColor: colors.textPositive }} />
      <View style={{ width: total === 0 ? '0%' : `${100 - percent}%`, backgroundColor: colors.textDanger }} />
    </View>
  )
}

function VoteCount({ votes, showPercent = false }: { votes: Votes; showPercent?: boolean }) {
  const total = votes.yes_votes + votes.no_votes
  return (
    <Text style={styles.count}>
      <Text style={styles.yes}>{votes.yes_votes}</Text> sim · <Text style={styles.no}>{votes.no_votes}</Text> não
      {showPercent && total > 0 ? ` · ${yesPercent(votes)}% a favor` : ''}
    </Text>
  )
}

/** Fora da votação e sem nenhum voto não há placar para mostrar. */
const hasScore = (p: Proposal): boolean => p.status === 'voting' || p.yes_votes + p.no_votes > 0

/** Placar do card: barra, contagem e, em votação, o prazo. */
export function CardVotes({ proposal: p, now }: { proposal: Proposal; now: number }) {
  if (!hasScore(p)) return null
  return (
    <View style={styles.box}>
      <VoteTrack votes={p} height={4} />
      <View style={styles.row}>
        <VoteCount votes={p} />
        {p.status === 'voting' ? <Text style={styles.time}>{timeLeftLabel(p.voting_ends_at, now)} restantes</Text> : null}
      </View>
    </View>
  )
}

/** Placar da proposta aberta, com a porcentagem a favor. */
export function DetailVotes({ proposal: p }: { proposal: Proposal }) {
  if (!hasScore(p)) return null
  return (
    <View style={styles.box}>
      <VoteTrack votes={p} height={6} />
      <VoteCount votes={p} showPercent />
    </View>
  )
}

interface VoteButtonsProps {
  myVote: Proposal['my_vote']
  busy: boolean
  onVote: (approve: boolean) => void
  onRemoveVote: () => void
}

/** Sim / Não; votar de novo no mesmo tira o voto. */
export function VoteButtons({ myVote, busy, onVote, onRemoveVote }: VoteButtonsProps) {
  const press = (approve: boolean) => (myVote === approve ? onRemoveVote() : onVote(approve))
  return (
    <View style={styles.buttons}>
      <VoteButton label="Sim" icon="checkmark" color={colors.greenStrong} selected={myVote === true} busy={busy} onPress={() => press(true)} />
      <VoteButton label="Não" icon="close" color={colors.redStrong} selected={myVote === false} busy={busy} onPress={() => press(false)} />
    </View>
  )
}

interface VoteButtonProps {
  label: string
  icon: 'checkmark' | 'close'
  color: string
  selected: boolean
  busy: boolean
  onPress: () => void
}

function VoteButton({ label, icon, color, selected, busy, onPress }: VoteButtonProps) {
  const text = selected ? colors.white : colors.textNormal
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.button, selected && { backgroundColor: color, borderColor: color }, pressed && styles.pressed, busy && styles.busy]}
    >
      <Ionicons name={icon} size={18} color={text} />
      <Text style={[styles.buttonText, { color: text }]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  track: { flexDirection: 'row', overflow: 'hidden', borderRadius: radius.pill, backgroundColor: veil(0.1) },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm },
  count: { color: colors.textSecondary, fontSize: fontSize.sm },
  yes: { color: colors.textPositive, fontWeight: '700' },
  no: { color: colors.textDanger, fontWeight: '700' },
  time: { color: colors.textWarning, fontSize: fontSize.sm },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  button: { flex: 1, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal },
  buttonText: { fontSize: fontSize.sm, fontWeight: '600' },
  pressed: { opacity: 0.8 },
  busy: { opacity: 0.5 }
})
