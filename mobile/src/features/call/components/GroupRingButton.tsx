import { useState } from 'react'
import { IconButton } from '../../../shared/ui/IconButton'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { useAuthStore } from '../../auth/store/authStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useGroupCall } from '../hooks/useGroupCalls'
import { missingFromCall } from '../lib/groupCalls'
import { useCallSessionStore } from '../store/callSessionStore'
import { GroupRingList } from './GroupRingList'

/** Na chamada de grupo: escolher quem chamar de novo entre quem ainda não entrou. Com todos dentro, some. */
export function GroupRingButton() {
  const [open, setOpen] = useState(false)
  const conversationId = useCallSessionStore((s) => (s.kind === 'group' ? s.conversationId : null))
  const call = useGroupCall(conversationId)
  const members = useConversationsStore((s) => s.conversations.find((c) => c.id === conversationId)?.members)
  const meId = useAuthStore((s) => s.user?.id)
  const missing = missingFromCall(members ?? [], call, meId)
  if (!call || (missing.length === 0 && !open)) return null
  return (
    <>
      <IconButton icon="person-add" label="Chamar quem não entrou" onPress={() => setOpen(true)} />
      {open ? (
        <ModalSheet title="Chamar para a chamada" onClose={() => setOpen(false)}>
          <GroupRingList people={missing} call={call} />
        </ModalSheet>
      ) : null}
    </>
  )
}
