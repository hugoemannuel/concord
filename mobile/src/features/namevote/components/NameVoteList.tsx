import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import type { NameVoteView } from '../api/nameVote'
import { optionMeta, sortOptions, type RankedOption } from '../lib/nameVote'
import { useNameVoteStore } from '../store/nameVoteStore'

function VoteButton({ option, mine }: { option: RankedOption; mine: boolean }) {
  const { busy, vote, unvote } = useNameVoteStore()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={mine ? `Tirar meu voto de ${option.name}` : `Votar em ${option.name}`}
      accessibilityState={{ selected: mine, disabled: busy }}
      disabled={busy}
      onPress={() => void (mine ? unvote() : vote(option.id))}
      style={({ pressed }) => [styles.vote, mine && styles.voted, (pressed || busy) && styles.dim]}
    >
      {mine ? <Ionicons name="checkmark" size={16} color={colors.white} /> : null}
      <Text style={[styles.voteText, mine && styles.votedText]}>{mine ? 'Seu voto' : 'Votar'}</Text>
    </Pressable>
  )
}

function Row({ option, view }: { option: RankedOption; view: NameVoteView }) {
  const mine = view.my_vote === option.id
  const remove = useNameVoteStore((s) => s.remove)
  return (
    <View style={[styles.row, mine && styles.mine]}>
      <View style={styles.line}>
        <Text style={styles.rank}>{`${option.rank}º`}</Text>
        <View style={styles.texts}>
          <Text style={styles.name}>{option.name}</Text>
          <Text style={styles.meta}>{optionMeta(option, option.pct)}</Text>
        </View>
        {view.can_moderate ? <IconButton icon="trash-outline" label={`Remover ${option.name}`} danger onPress={() => void remove(option.id)} /> : null}
        {view.closed ? null : <VoteButton option={option} mine={mine} />}
      </View>
      <View style={styles.track}>
        <View style={[styles.bar, mine && styles.barMine, { width: `${option.pct}%` }]} />
      </View>
    </View>
  )
}

/** Os nomes, com a barra de votos de cada um. */
export function NameVoteList({ view }: { view: NameVoteView }) {
  const sort = useNameVoteStore((s) => s.sort)
  return (
    <View style={styles.list}>
      {sortOptions(view.options, view.total, sort).map((option) => (
        <Row key={option.id} option={option} view={view} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  mine: { borderColor: colors.green },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rank: { minWidth: 22, color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600', textAlign: 'right' },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  meta: { color: colors.textMuted, fontSize: fontSize.xs },
  vote: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal },
  voted: { borderColor: colors.greenStrong, backgroundColor: colors.greenStrong },
  dim: { opacity: 0.6 },
  voteText: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  votedText: { color: colors.white },
  track: { height: 6, marginLeft: 30, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.bgAccent },
  bar: { height: '100%', borderRadius: 3, backgroundColor: colors.interactiveNormal },
  barMine: { backgroundColor: colors.green }
})
