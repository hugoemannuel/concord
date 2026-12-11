import { useRef, useState } from 'react'
import ActionMenu from '../../../shared/ui/ActionMenu'
import IconButton from '../../../shared/ui/IconButton'
import { DotsIcon } from '../../../shared/ui/icons'
import type { ProposalStatus } from '../api/proposals'
import { cardMenuGroups, moveTarget, type CardAction, type CardMenuInput } from '../lib/cardMenu'
import { archiveWithUndo } from '../store/archiveActions'
import { stopPropagation } from './ProposalCardParts'

/** O "…" do card: mover de coluna, arquivar e excluir, num menu só. */
function CardActionsMenu({
  proposalId,
  busy,
  onMove,
  onDelete,
  ...input
}: CardMenuInput & {
  proposalId: string
  busy: boolean
  onMove: (status: ProposalStatus) => void
  onDelete: () => void
}): React.JSX.Element | null {
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const groups = cardMenuGroups(input)
  if (groups.length === 0) return null

  const run = (action: CardAction): void => {
    const target = moveTarget(action)
    if (target) onMove(target)
    else if (action === 'archive') void archiveWithUndo(proposalId)
    else onDelete()
  }

  return (
    <span className="-mr-1 -mt-1 shrink-0" onClick={stopPropagation} onKeyDown={stopPropagation}>
      <IconButton
        ref={anchor}
        icon={DotsIcon}
        label="Ações da proposta"
        size="sm"
        disabled={busy}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      />
      {open && anchor.current && (
        <ActionMenu
          anchor={anchor.current}
          groups={groups}
          label="Ações da proposta"
          onAction={run}
          onClose={() => setOpen(false)}
        />
      )}
    </span>
  )
}

export default CardActionsMenu
