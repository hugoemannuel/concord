import { useEffect, useRef } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native'
import { useNow } from '../../../shared/hooks/useNow'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MAX_CONTENT_WIDTH, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { KeyboardScreen } from '../../../shared/ui/KeyboardScreen'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { UnsavedGuard } from '../../../shared/ui/UnsavedGuard'
import { useAuthStore } from '../../auth/store/authStore'
import type { Proposal, ProposalComment } from '../api/proposals'
import { useCommentActions } from '../hooks/useCommentActions'
import { useProposalBoard } from '../hooks/useProposalBoard'
import { useProposalComments } from '../hooks/useProposalComments'
import { useArchivedProposalStore } from '../store/archivedProposalStore'
import { useProposalStore } from '../store/proposalStore'
import { refreshBoard } from '../store/refresh'
import { BoardConfirms } from './BoardConfirms'
import { CommentComposer } from './CommentComposer'
import { CommentRow } from './CommentRow'
import { CommentSheets } from './CommentSheets'
import { ProposalDetailHeader } from './ProposalDetailHeader'

interface ProposalDetailScreenProps {
  proposalId: string
  onBack: () => void
  onEdit: () => void
}

const loadBoard = () => useProposalStore.getState().fetchProposals()

/** A proposta aberta: do quadro (com as ações) ou das arquivadas (só leitura e comentários). */
export function ProposalDetailScreen({ proposalId, onBack, onEdit }: ProposalDetailScreenProps) {
  const inBoard = useProposalStore((s) => s.proposals.find((p) => p.id === proposalId))
  const archived = useArchivedProposalStore((s) => s.items.find((p) => p.id === proposalId))
  const isTech = useProposalStore((s) => s.isTech)
  const proposal = inBoard ?? archived
  useLeaveWhenGone(Boolean(proposal), onBack)
  return (
    <KeyboardScreen style={styles.screen}>
      <UnsavedGuard onBack={onBack}>
        {(back) => (
          <>
            <View style={styles.bar}>
              <IconButton icon="arrow-back" label="Voltar" onPress={back} />
              <Text style={styles.barTitle}>Propostas</Text>
            </View>
            {proposal ? <Conversation key={proposalId} proposal={proposal} isTech={Boolean(inBoard) && isTech} onEdit={onEdit} /> : <Missing />}
          </>
        )}
      </UnsavedGuard>
    </KeyboardScreen>
  )
}

/** Apagada ou arquivada com ela aberta: volta para o quadro. Link antigo (nunca apareceu) mostra o aviso. */
function useLeaveWhenGone(present: boolean, onBack: () => void): void {
  const seen = useRef(false)
  const leave = useRef(onBack)
  leave.current = onBack
  useEffect(() => {
    if (seen.current && !present) leave.current()
    seen.current = present
  }, [present])
}

/** Ainda carregando o quadro, não carregou, ou a proposta não existe mais. */
function Missing() {
  const loaded = useProposalStore((s) => s.loaded)
  const failed = useProposalStore((s) => s.failed)
  useEffect(() => {
    if (!useProposalStore.getState().loaded) void loadBoard()
  }, [])
  return (
    <View style={styles.center}>
      {loaded ? <Text style={styles.gone}>Esta proposta não está mais no quadro.</Text> : null}
      {!loaded && failed ? <LoadFailed text="Não foi possível carregar as propostas." onRetry={() => void loadBoard()} /> : null}
      {!loaded && !failed ? <ActivityIndicator accessibilityLabel="Carregando" color={colors.brand} /> : null}
    </View>
  )
}

function Conversation({ proposal, isTech, onEdit }: { proposal: Proposal; isTech: boolean; onEdit: () => void }) {
  const meId = useAuthStore((s) => s.user?.id ?? null)
  const now = useNow()
  const board = useProposalBoard(meId)
  const conversation = useProposalComments(proposal.id)
  const { comments, load, highlight } = conversation
  const actions = useCommentActions(proposal.id, meId, conversation.replyTo)
  const list = useRef<FlatList<ProposalComment>>(null)
  const pull = usePullToRefresh(() => Promise.all([load(), refreshBoard()]))

  const jumpTo = (commentId: string): void => {
    const index = comments.findIndex((c) => c.id === commentId)
    if (index < 0) return showToast('Esse comentário não está mais aqui.')
    list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true })
    highlight(commentId)
  }

  return (
    <>
      <FlatList
        ref={list}
        data={comments}
        keyExtractor={(c) => c.id}
        extraData={conversation.highlightId}
        renderItem={({ item }) => (
          <CommentRow
            comment={item}
            meId={meId}
            highlighted={conversation.highlightId === item.id}
            onMenu={() => actions.openMenu(item)}
            onReact={(emoji) => void actions.react(item, emoji)}
            onAddReaction={() => actions.openPicker(item)}
            onJump={jumpTo}
          />
        )}
        ListHeaderComponent={<ProposalDetailHeader proposal={proposal} viewer={{ meId, isTech, now }} busy={board.busyId === proposal.id} actions={board.actions(proposal.id)} conversation={conversation} onEdit={onEdit} />}
        // Comentário ainda não desenhado: chega perto pela altura média e tenta de novo.
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false })
          setTimeout(() => list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true }), 100)
        }}
        refreshControl={pull}
        keyboardShouldPersistTaps="handled"
        style={styles.list}
        contentContainerStyle={styles.content}
      />
      <CommentComposer
        proposalId={proposal.id}
        replyingTo={conversation.replyingTo}
        onCancelReply={() => conversation.replyTo(null)}
        onSent={() => requestAnimationFrame(() => list.current?.scrollToEnd({ animated: true }))}
      />
      <CommentSheets actions={actions} meId={meId} isTech={isTech} />
      <BoardConfirms board={board} />
    </>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  barTitle: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  gone: { color: colors.textMuted, fontSize: fontSize.md, textAlign: 'center' },
  list: { flex: 1 },
  content: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingBottom: spacing.lg }
})
