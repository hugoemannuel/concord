// Porte do desktop (frontend/src/renderer/src/features/proposals/lib/cardMenu.ts): as opções abrem numa folha.
// Itens do menu "…" do card de proposta: mover (time tech), arquivar e excluir.
import type { ProposalStatus } from '../api/proposals'
import { moveTargets, STATUS_ACTION_LABEL } from './proposals'

/** Item do menu do card (no desktop, o ActionMenuItem do menu). */
export interface CardMenuItem {
  action: CardAction
  label: string
  danger?: boolean
}

export type CardAction = `move:${ProposalStatus}` | 'archive' | 'delete'

export interface CardMenuInput {
  status: ProposalStatus
  isTech: boolean
  /** Concluída ou recusada: o time tech pode arquivar. */
  canArchive: boolean
  canDelete: boolean
}

/** Grupos do menu; vazio quando a pessoa não pode fazer nada no card. */
export function cardMenuGroups(input: CardMenuInput): CardMenuItem[][] {
  const move: CardMenuItem[] = input.isTech
    ? moveTargets(input.status).map((s) => ({
        action: `move:${s}`,
        label: `Mover para ${STATUS_ACTION_LABEL[s]}`
      }))
    : []
  const rest: CardMenuItem[] = []
  if (input.canArchive) rest.push({ action: 'archive', label: 'Arquivar' })
  if (input.canDelete) rest.push({ action: 'delete', label: 'Excluir proposta', danger: true })
  return [move, rest].filter((g) => g.length > 0)
}

/** A coluna de destino de uma ação de mover; null nas outras. */
export function moveTarget(action: CardAction): ProposalStatus | null {
  return action.startsWith('move:') ? (action.slice(5) as ProposalStatus) : null
}
