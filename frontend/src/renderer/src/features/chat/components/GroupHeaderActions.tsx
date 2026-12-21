import { useState } from 'react'
import GroupCallButtons from '../../call/components/GroupCallButtons'
import DisappearingButton from '../../disappearing/components/DisappearingButton'
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery'
import ActionMenu from '../../../shared/ui/ActionMenu'
import IconButton from '../../../shared/ui/IconButton'
import { DotsIcon, UserPlusIcon } from '../../../shared/ui/icons'
import MembersToggleButton from './MembersToggleButton'

/** Abaixo disso o topo não comporta todos os botões ao lado do nome do grupo. */
const ROOMY_QUERY = '(min-width: 1024px)'

interface GroupHeaderActionsProps {
  conversationId: string
  /** O grupo chegou ao máximo de pessoas. */
  full: boolean
  membersShown: boolean
  onToggleMembers: () => void
  onAdd: () => void
  onLeave: () => void
}

/** Os botões do topo do grupo; com pouco espaço, os menos usados vão para o "Mais ações". */
function GroupHeaderActions(props: GroupHeaderActionsProps): React.JSX.Element {
  const roomy = useMediaQuery(ROOMY_QUERY, true)
  return (
    <>
      <GroupCallButtons conversationId={props.conversationId} />
      {roomy && (
        <IconButton
          icon={UserPlusIcon}
          label="Adicionar amigos ao grupo"
          onClick={props.onAdd}
          disabled={props.full}
        />
      )}
      <DisappearingButton conversationId={props.conversationId} />
      {roomy ? <RoomyActions {...props} /> : <MoreActions {...props} />}
    </>
  )
}

function RoomyActions({
  membersShown,
  onToggleMembers,
  onLeave
}: GroupHeaderActionsProps): React.JSX.Element {
  return (
    <>
      <MembersToggleButton shown={membersShown} onToggle={onToggleMembers} />
      <button
        type="button"
        onClick={onLeave}
        className="focus-ring cursor-pointer rounded-md px-2 py-1 text-ds-sm font-medium text-danger hover:bg-danger/10"
      >
        Sair do grupo
      </button>
    </>
  )
}

function MoreActions({
  full,
  membersShown,
  onToggleMembers,
  onAdd,
  onLeave
}: GroupHeaderActionsProps): React.JSX.Element {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const run = { members: onToggleMembers, add: onAdd, leave: onLeave }
  const members = membersShown ? 'Ocultar lista de membros' : 'Mostrar lista de membros'
  return (
    <>
      <IconButton
        icon={DotsIcon}
        label="Mais ações"
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        onClick={(e) => {
          const button = e.currentTarget
          setAnchor((open) => (open ? null : button))
        }}
      />
      {anchor && (
        <ActionMenu
          anchor={anchor}
          groups={[
            [
              { action: 'members' as const, label: members },
              ...(full ? [] : [{ action: 'add' as const, label: 'Adicionar amigos ao grupo' }])
            ],
            [{ action: 'leave' as const, label: 'Sair do grupo', danger: true }]
          ]}
          onAction={(action) => run[action]()}
          onClose={() => setAnchor(null)}
        />
      )}
    </>
  )
}

export default GroupHeaderActions
