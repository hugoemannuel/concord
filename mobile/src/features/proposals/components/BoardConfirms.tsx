import { StyleSheet, Text } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import type { Proposal, ProposalStatus } from '../api/proposals'
import type { ProposalBoardState } from '../hooks/useProposalBoard'
import { STATUS_ACTION_LABEL } from '../lib/proposals'

function Move({ card, status }: { card: Proposal; status: ProposalStatus }) {
  return (
    <>
      Mover <Text style={styles.strong}>“{card.title}”</Text> para <Text style={styles.strong}>{STATUS_ACTION_LABEL[status]}</Text>
    </>
  )
}

/**
 * As confirmações do quadro: encerrar a votação (não reabre), tomar a tarefa de outro dev e excluir. No
 * computador excluir não pergunta; no celular, um toque sem querer apagaria a proposta de todo mundo.
 */
export function BoardConfirms({ board }: { board: ProposalBoardState }) {
  const { closeConfirm, takeoverConfirm, deleting, cancel } = board
  if (closeConfirm) {
    const { card, status } = closeConfirm
    return (
      <ConfirmSheet title="Encerrar a votação?" confirmLabel="Encerrar e mover" tone="primary" onConfirm={() => board.confirmMove({ id: card.id, status })} onClose={cancel}>
        <Move card={card} status={status} /> encerra a votação agora, com <Text style={styles.yes}>{card.yes_votes} sim</Text> e <Text style={styles.no}>{card.no_votes} não</Text>. Não dá para reabri-la.
      </ConfirmSheet>
    )
  }
  if (takeoverConfirm) {
    const { card, status } = takeoverConfirm
    return (
      <ConfirmSheet title="Tirar a tarefa do colega?" confirmLabel="Mover e assumir" tone="primary" onConfirm={() => board.confirmMove({ id: card.id, status }, true)} onClose={cancel}>
        Está com <Text style={styles.strong}>{card.assignee?.name}</Text>
        {'\n\n'}
        <Move card={card} status={status} /> passa a tarefa para você.
      </ConfirmSheet>
    )
  }
  if (!deleting) return null
  return (
    <ConfirmSheet title="Excluir proposta?" confirmLabel="Excluir" onConfirm={() => board.confirmDelete(deleting.id)} onClose={cancel}>
      <Text style={styles.strong}>“{deleting.title}”</Text>, os votos e os comentários dela serão apagados. Isso não pode ser desfeito.
    </ConfirmSheet>
  )
}

const styles = StyleSheet.create({
  strong: { color: colors.textStrong, fontWeight: '600' },
  yes: { color: colors.textPositive },
  no: { color: colors.textDanger }
})
