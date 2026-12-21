import { useState } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import type { ConversationOtherUser } from '../../chat/api/conversations'
import { UserPlusIcon } from '../../../shared/ui/icons'
import IconButton from '../../../shared/ui/IconButton'
import Modal from '../../../shared/ui/Modal'
import { missingFromCall, type GroupCall } from '../lib/groupCalls'
import GroupRingList from './GroupRingList'

/** Abre a lista de quem ainda não entrou na chamada, para chamar de novo. Todos dentro: some. */
function GroupRingButton({
  members,
  call
}: {
  members: ConversationOtherUser[]
  call: GroupCall | undefined
}): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  const meId = useAuthStore((s) => s.user?.id)
  const missing = missingFromCall(members, call, meId)
  if (!call || (missing.length === 0 && !open)) return null
  return (
    <>
      <IconButton
        icon={UserPlusIcon}
        label="Chamar quem não entrou"
        variant="filled"
        size="sm"
        onClick={() => setOpen(true)}
      />
      <Modal open={open} title="Quem não entrou" onClose={() => setOpen(false)}>
        <GroupRingList people={missing} call={call} />
      </Modal>
    </>
  )
}

export default GroupRingButton
