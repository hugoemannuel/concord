// Itens do menu "…" do card de proposta: mover (time tech), arquivar e excluir.
import type { ActionMenuItem } from '../../../shared/ui/ActionMenu'
import type { ProposalStatus } from '../api/proposals'
import { moveTargets, STATUS_ACTION_LABEL } from './proposals'

export type CardAction = `move:${ProposalStatus}` | 'archive' | 'delete'

export interface CardMenuInput {
  status: ProposalStatus
  isTech: boolean
  /** Concluída ou recusada: o time tech pode arquivar. */
  canArchive: boolean
  canDelete: boolean
}

/** Grupos do menu; vazio quando a pessoa não pode fazer nada no card. */
export function cardMenuGroups(input: CardMenuInput): ActionMenuItem<CardAction>[][] {
  const move: ActionMenuItem<CardAction>[] = input.isTech
    ? moveTargets(input.status).map((s) => ({
        action: `move:${s}`,
        label: `Mover para ${STATUS_ACTION_LABEL[s]}`
      }))
    : []
  const rest: ActionMenuItem<CardAction>[] = []
  if (input.canArchive) rest.push({ action: 'archive', label: 'Arquivar' })
  if (input.canDelete) rest.push({ action: 'delete', label: 'Excluir proposta', danger: true })
  return [move, rest].filter((g) => g.length > 0)
}

/** A coluna de destino de uma ação de mover; null nas outras. */
export function moveTarget(action: CardAction): ProposalStatus | null {
  return action.startsWith('move:') ? (action.slice(5) as ProposalStatus) : null
}
