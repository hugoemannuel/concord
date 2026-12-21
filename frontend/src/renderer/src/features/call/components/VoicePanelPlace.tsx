import { useNavigate } from 'react-router-dom'
import { useServerStore } from '../../servers/store/serverStore'
import { useDirectCallNicknames } from '../../servers/hooks/useServerNames'
import { useCallChannelName } from '../hooks/useCallChannelName'
import { useCallGroup } from '../hooks/useGroupCall'
import { isDirectCall } from '../lib/callKind'
import { voicePanelLabel, voicePanelRoute } from '../lib/voicePanel'
import { useCallStore } from '../store/callStore'

/** Onde é a call: "canal / servidor" o nome da pessoa da DM ou o do grupo; clicar leva até lá. */
export default function VoicePanelPlace(): React.JSX.Element {
  const navigate = useNavigate()
  const type = useCallStore((s) => s.type)
  const channelId = useCallStore((s) => s.channelId)
  const serverId = useCallStore((s) => s.serverId)
  // Só a outra pessoa da DM: sem re-render a cada mudança na lista da call.
  const peerId = useCallStore((s) => s.participants[0]?.id ?? null)
  const peerName = useCallStore((s) => s.participants[0]?.display_name)
  const nickname = useDirectCallNicknames()?.[peerId ?? '']
  const serverName = useServerStore((s) =>
    serverId ? s.servers.find((srv) => srv.id === serverId)?.name : undefined
  )
  const channelName = useCallChannelName(type === 'channel' ? serverId : null, channelId)
  const group = useCallGroup()
  const label = voicePanelLabel({
    type,
    channelName,
    serverName,
    peerName: nickname ?? peerName,
    groupName: group?.title
  })
  const route = voicePanelRoute({
    type,
    serverId,
    channelId,
    participants: peerId ? [{ id: peerId }] : [],
    conversationId: group?.conv.id
  })
  if (!route) {
    return (
      <p className="truncate text-ds-xs text-gray-400" title={label}>
        {label}
      </p>
    )
  }
  const goTitle = `${isDirectCall(type) ? 'Ir para a conversa' : 'Ir para o canal de voz'}: ${label}`
  return (
    <button
      type="button"
      onClick={() => navigate(route)}
      aria-label={goTitle}
      title={goTitle}
      className="block w-full cursor-pointer truncate text-left text-ds-xs text-gray-400 hover:text-gray-200 hover:underline"
    >
      {label}
    </button>
  )
}
