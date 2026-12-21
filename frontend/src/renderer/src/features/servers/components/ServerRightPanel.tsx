import SearchResultsPanel from '../../chat/components/SearchResultsPanel'
import VoiceChatPanel from '../../chat/components/VoiceChatPanel'
import ServerMemberList from './ServerMemberList'
import type { RightColumn } from '../lib/serverLayout'
import type { Server } from '../api/servers'
import { TopicPanel } from '../../topics/components/TopicView'
import type { OpenTopic } from '../../topics/hooks/useTopicView'

interface ServerRightPanelProps {
  right: RightColumn
  server: Server
  channelId: string | undefined
  topic: OpenTopic
}

/** A coluna da direita: resultados da busca, chat da call, tópico ou membros. */
function ServerRightPanel({
  right,
  server,
  channelId,
  topic
}: ServerRightPanelProps): React.JSX.Element {
  if (right === 'search') {
    return <SearchResultsPanel scope={{ kind: 'server', id: server.id }} />
  }
  if (right === 'voiceChat' && channelId) return <VoiceChatPanel channelId={channelId} />
  if (right === 'topic') return <TopicPanel open={topic} />
  return <ServerMemberList server={server} />
}

export default ServerRightPanel
