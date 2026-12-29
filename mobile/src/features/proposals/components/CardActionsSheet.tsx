import type { MenuIcon } from '../../../shared/ui/MenuItem'
import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { ProposalStatus } from '../api/proposals'
import type { ProposalActions } from '../hooks/useProposalBoard'
import { moveTarget, type CardAction, type CardMenuItem } from '../lib/cardMenu'
import { moveTargets, STATUS_ACTION_LABEL } from '../lib/proposals'
import { archiveWithUndo } from '../store/archiveActions'

/** Ícone de cada coluna no "Mover para…". */
const MOVE_ICON: Record<ProposalStatus, MenuIcon> = {
  voting: 'time-outline',
  proposed: 'thumbs-up-outline',
  in_progress: 'construct-outline',
  done: 'checkmark-done-outline',
  rejected: 'close-circle-outline'
}

function iconOf(action: CardAction): MenuIcon {
  const target = moveTarget(action)
  if (target) return MOVE_ICON[target]
  return action === 'archive' ? 'archive-outline' : 'trash-outline'
}

interface CardActionsSheetProps {
  proposalId: string
  groups: CardMenuItem[][]
  actions: Pick<ProposalActions, 'onMove' | 'onDelete'>
  onClose: () => void
}

/** O "…" do card: mover de coluna, arquivar e excluir, numa folha só. */
export function CardActionsSheet({ proposalId, groups, actions, onClose }: CardActionsSheetProps) {
  const run = (action: CardAction): void => {
    onClose()
    const target = moveTarget(action)
    if (target) void actions.onMove(target)
    else if (action === 'archive') void archiveWithUndo(proposalId)
    else actions.onDelete()
  }
  return (
    <ModalSheet title="Ações da proposta" onClose={onClose}>
      {groups.map((group) => (
        <MenuList key={group[0].action} label="Ações da proposta">
          {group.map((item) => (
            <MenuItem key={item.action} icon={iconOf(item.action)} label={item.label} tone={item.danger ? 'danger' : undefined} onPress={() => run(item.action)} />
          ))}
        </MenuList>
      ))}
    </ModalSheet>
  )
}

/** "Mover para…" do time tech: qualquer coluna, a qualquer hora. */
export function MoveSheet({ status, onMove, onClose }: { status: ProposalStatus; onMove: (status: ProposalStatus) => void; onClose: () => void }) {
  return (
    <ModalSheet title="Mover para…" onClose={onClose}>
      <MenuList label="Mover proposta para">
        {moveTargets(status).map((target) => (
          <MenuItem
            key={target}
            icon={MOVE_ICON[target]}
            label={STATUS_ACTION_LABEL[target]}
            onPress={() => {
              onClose()
              onMove(target)
            }}
          />
        ))}
      </MenuList>
    </ModalSheet>
  )
}
