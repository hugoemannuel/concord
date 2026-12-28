import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import type { Proposal } from '../api/proposals'
import type { ProposalActions } from '../hooks/useProposalBoard'
import type { ProposalConversation } from '../hooks/useProposalComments'
import { canVote, closeLabel } from '../lib/proposals'
import type { CardViewer } from './ProposalCard'
import { DetailActions, DetailByline, DetailFacts, DetailImages, SideLabel } from './ProposalDetailParts'
import { DetailVotes, VoteButtons } from './ProposalVotes'

interface ProposalDetailHeaderProps {
  proposal: Proposal
  viewer: CardViewer
  busy: boolean
  actions: ProposalActions
  conversation: ProposalConversation
  onEdit: () => void
}

/** Tudo da proposta aberta que vem antes dos comentários. */
export function ProposalDetailHeader({ proposal: p, viewer, busy, actions, conversation, onEdit }: ProposalDetailHeaderProps) {
  const closed = closeLabel(p)
  const voting = canVote(p, viewer.now)
  const hasVotes = p.status === 'voting' || p.yes_votes + p.no_votes > 0
  return (
    <View style={styles.header}>
      <Text accessibilityRole="header" style={styles.title}>
        {p.title}
      </Text>
      <DetailByline proposal={p} now={viewer.now} />
      {hasVotes ? (
        <View style={styles.panel}>
          <SideLabel>Votação</SideLabel>
          <DetailVotes proposal={p} />
          {voting ? <VoteButtons myVote={p.my_vote} busy={busy} onVote={(approve) => void actions.onVote(approve)} onRemoveVote={() => void actions.onRemoveVote()} /> : null}
        </View>
      ) : null}
      {p.description ? (
        <Text selectable style={styles.description}>
          {p.description}
        </Text>
      ) : null}
      <DetailImages images={p.images} />
      {closed ? <Text style={styles.closed}>{closed}</Text> : null}
      <View style={styles.panel}>
        <DetailFacts proposal={p} />
        <DetailActions proposal={p} viewer={viewer} busy={busy} actions={actions} onEdit={onEdit} />
      </View>
      <CommentsHeading conversation={conversation} />
    </View>
  )
}

/** "Comentários (3)" e, sem nenhum, por que a lista está vazia. */
function CommentsHeading({ conversation }: { conversation: ProposalConversation }) {
  const { comments, loaded, failed, load } = conversation
  return (
    <View style={styles.comments}>
      <Text accessibilityRole="header" style={styles.commentsTitle}>
        Comentários{comments.length > 0 ? ` (${comments.length})` : ''}
      </Text>
      {failed ? <LoadFailed text="Não foi possível carregar os comentários." onRetry={() => void load()} /> : null}
      {!loaded && !failed ? <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} /> : null}
      {loaded && comments.length === 0 ? <Text style={styles.closed}>Ninguém comentou ainda. Comece a conversa!</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  header: { gap: spacing.lg, padding: spacing.lg },
  title: { color: colors.textStrong, fontSize: fontSize.xl, fontWeight: '700' },
  description: { color: colors.textNormal, fontSize: fontSize.md, lineHeight: 24 },
  closed: { color: colors.textMuted, fontSize: fontSize.sm },
  panel: { gap: spacing.lg, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.bgTertiary },
  comments: { gap: spacing.md },
  commentsTitle: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' }
})
