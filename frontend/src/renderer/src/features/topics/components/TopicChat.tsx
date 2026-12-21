import ChatPane from '../../chat/components/ChatPane'
import { chatPermissionsFor } from '../../chat/lib/chatPermissions'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { useServerMentionable } from '../../servers/hooks/useServerMentionable'
import type { Topic } from '../api/topics'
import { lockedReason } from '../lib/topicRules'

/** As mensagens do tópico: o mesmo chat de qualquer canal, com as permissões do canal pai. */
function TopicChat({ topic, forum }: { topic: Topic; forum: boolean }): React.JSX.Element {
  const permissions = chatPermissionsFor(useServerAccess().channelPerms(topic.id))
  const mentionable = useServerMentionable()
  return (
    <ChatPane
      room={`channel:${topic.id}`}
      serverId={topic.server_id}
      placeholder={forum ? 'Responder ao post' : 'Mensagem no tópico'}
      mentionable={mentionable}
      canMentionEveryone={permissions.canMentionEveryone}
      permissions={permissions}
      disabledReason={lockedReason(topic, permissions.canSend, forum)}
    />
  )
}

export default TopicChat
