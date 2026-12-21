import ChatPane from '../../chat/components/ChatPane'
import { chatPermissionsFor } from '../../chat/lib/chatPermissions'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { useServerMentionable } from '../../servers/hooks/useServerMentionable'
import type { Topic } from '../api/topics'
import { topicNoun } from '../lib/topicMenu'

/** Fechado pela moderação e a pessoa não modera: o aviso no lugar do campo. */
export function lockedReason(topic: Topic, canSend: boolean, forum: boolean): string | undefined {
  if (!topic.locked || canSend) return undefined
  return `Este ${topicNoun(forum)} foi fechado pela moderação. Só ela pode escrever aqui.`
}

/** As mensagens do tópico: o mesmo chat de qualquer canal, com as permissões do canal pai. */
function TopicChat({ topic, forum }: { topic: Topic; forum: boolean }): React.JSX.Element {
  const permissions = chatPermissionsFor(useServerAccess().channelPerms(topic.id))
  const mentionable = useServerMentionable()
  return (
    <ChatPane
      room={`channel:${topic.id}`}
      serverId={topic.server_id}
      placeholder={`Mensagem em ${topic.name}`}
      mentionable={mentionable}
      canMentionEveryone={permissions.canMentionEveryone}
      permissions={permissions}
      disabledReason={lockedReason(topic, permissions.canSend, forum)}
    />
  )
}

export default TopicChat
