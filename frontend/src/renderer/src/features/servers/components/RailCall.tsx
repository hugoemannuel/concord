import { useNavigate } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { useCallGroup } from '../../call/hooks/useGroupCall'
import type { CallUserInfo } from '../../call/lib/callTypes'
import { useCallStore, type CallState } from '../../call/store/callStore'
import { currentCallRoute } from '../../call/store/currentCallRoute'
import type { ConversationSummary } from '../../chat/api/conversations'
import { useChatStore } from '../../chat/store/chatStore'
import GroupIcon from '../../friends/components/GroupIcon'
import { useFriendLook } from '../../personalNotes/hooks/useFriendNames'
import Avatar from '../../../shared/ui/Avatar'
import RailDmItem from './RailDmItem'

const SIZE = 48

type Peer = Pick<CallUserInfo, 'id' | 'username' | 'display_name' | 'avatar_url'>

interface ViewProps {
  call: Pick<CallState, 'status' | 'type' | 'conversationId' | 'participants'>
  /** A conversa da chamada (undefined enquanto a lista não carregou). */
  conv: ConversationSummary | undefined
  /** O nome do grupo (null numa DM). */
  groupTitle: string | null
  unread: number
  onOpen: () => void
}

function PeerItem({ peer, unread, onOpen }: { peer: Peer; unread: number; onOpen: () => void }): React.JSX.Element {
  const { name } = useFriendLook(peer.id, { name: peer.display_name || peer.username })
  return (
    <RailDmItem name={name} unread={unread} inCall onOpen={onOpen}>
      <Avatar userId={peer.id} name={name} avatarUrl={peer.avatar_url} size={SIZE} animate="hover" />
    </RailDmItem>
  )
}

/** O item em cada estado (sem store). */
export function RailCallView({ call, conv, groupTitle, unread, onOpen }: ViewProps): React.JSX.Element | null {
  if (call.status === 'idle') return null
  if (call.type === 'group' && conv && groupTitle !== null) {
    return (
      <RailDmItem name={groupTitle} unread={unread} inCall onOpen={onOpen}>
        <GroupIcon id={conv.id} iconUrl={conv.icon_url} size={SIZE} />
      </RailDmItem>
    )
  }
  // A conversa primeiro: a chamada só recebe a foto da pessoa quando ela atende.
  const peer = conv?.other_user ?? call.participants[0]
  return call.type === 'dm' && peer ? <PeerItem peer={peer} unread={unread} onOpen={onOpen} /> : null
}

/**
 * Logo abaixo do início: a chamada privada em que estou (#921), com o rosto de quem
 * está do outro lado (ou o ícone do grupo). Clicar volta para ela; some ao desligar.
 */
function RailCall({ onOpen }: { onOpen: () => void }): React.JSX.Element | null {
  const navigate = useNavigate()
  const call = useCallStore(
    useShallow(({ status, type, conversationId, participants }) => ({ status, type, conversationId, participants }))
  )
  const conv = useChatStore((s) => s.conversations.find((c) => c.id === call.conversationId))
  const groupTitle = useCallGroup()?.title ?? null
  const unread = useChatStore((s) => s.unreadByRoom[`conversation:${call.conversationId}`] ?? 0)

  const open = (): void => {
    const route = currentCallRoute()
    if (!route) return
    onOpen()
    navigate(route)
  }
  return <RailCallView call={call} conv={conv} groupTitle={groupTitle} unread={unread} onOpen={open} />
}

export default RailCall
