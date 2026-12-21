import GroupCallBanner from '../../call/components/GroupCallBanner'
import GroupCallView from '../../call/components/GroupCallView'
import { useInGroupCall } from '../../call/hooks/useGroupCall'
import type { Nicknames } from '../../personalNotes/lib/friendNames'
import type { ConversationOtherUser } from '../api/conversations'
import ChatPane from './ChatPane'

/** O chat do grupo: com a chamada por cima se estou nela, ou o aviso de que há uma. */
function GroupChatBody({
  conversationId,
  title,
  others,
  nicknames
}: {
  conversationId: string
  title: string
  others: ConversationOtherUser[]
  nicknames: Nicknames | undefined
}): React.JSX.Element {
  const inCall = useInGroupCall(conversationId)
  const pane = (
    <ChatPane
      room={`conversation:${conversationId}`}
      placeholder={`Conversar em ${title}`}
      mentionable={others.map((m) => ({
        username: m.username,
        display_name: m.display_name,
        nickname: nicknames?.[m.id]
      }))}
    />
  )
  if (inCall) return <GroupCallView>{pane}</GroupCallView>
  return (
    <>
      <GroupCallBanner conversationId={conversationId} />
      {pane}
    </>
  )
}

export default GroupChatBody
