import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { Proposal } from '../api/proposals'
import { archivedOnLabel, archiveStatusLabel } from '../lib/archive'
import { CommentCount } from './ProposalCard'

interface ArchivedProposalCardProps {
  proposal: Proposal
  canUnarchive: boolean
  busy: boolean
  onOpen: () => void
  onUnarchive: () => void
}

/** Cartão das arquivadas: leitura para todos (abre a proposta); o time tech ainda vê "Desarquivar". */
export function ArchivedProposalCard({ proposal: p, canUnarchive, busy, onOpen, onUnarchive }: ArchivedProposalCardProps) {
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir proposta arquivada: ${p.title}`} onPress={onOpen} style={({ pressed }) => [styles.open, pressed && styles.pressed]}>
        <View style={styles.row}>
          <Text style={styles.status}>{archiveStatusLabel(p.status)}</Text>
          <Text numberOfLines={1} style={styles.author}>
            {p.author_name}
          </Text>
        </View>
        <Text style={styles.title}>{p.title}</Text>
        {p.description ? (
          <Text numberOfLines={3} style={styles.muted}>
            {p.description}
          </Text>
        ) : null}
        <View style={styles.row}>
          <Text style={styles.muted}>{archivedOnLabel(p.archived_at)}</Text>
          <Text style={styles.muted}>
            {p.yes_votes} sim · {p.no_votes} não
          </Text>
          <CommentCount count={p.comment_count} />
        </View>
      </Pressable>
      {canUnarchive ? <Button title="Desarquivar" label={`Desarquivar ${p.title}`} variant="secondary" loading={busy} onPress={onUnarchive} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  open: { gap: spacing.sm },
  pressed: { opacity: 0.8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  status: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: veil(0.1), color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '500' },
  author: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.sm },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm }
})
