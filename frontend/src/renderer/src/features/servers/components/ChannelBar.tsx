import { useState } from 'react'
import MembersDrawerButton from '../../navigation/components/MembersDrawerButton'
import MobileNavButton from '../../navigation/components/MobileNavButton'
import TopicsButton from '../../topics/components/TopicsButton'
import { useCallStore } from '../../call/store/callStore'
import { useUIStore } from '../../../shared/store/uiStore'
import type { Channel } from '../api/channels'
import { channelBarInvite, voiceBarCallId } from '../lib/channelBarInvite'
import { ChannelActions, ChannelTitle } from './ChannelHeaderParts'

/** Voz tem o chat na chamada e fórum é uma lista de posts: neles não há fixadas na barra. */
const hasChat = (channel: Channel | undefined): boolean =>
  channel?.type !== 'voice' && channel?.type !== 'forum'

/** A barra do canal aberto: título, tópicos, fixadas e convidar. */
function ChannelBar({
  serverName,
  channelId,
  channel,
  canInvite,
  canModerate
}: {
  serverName: string
  channelId: string | undefined
  channel: Channel | undefined
  canInvite: boolean
  canModerate: boolean
}): React.JSX.Element {
  const openInviteModal = useUIStore((s) => s.openServerInviteModal)
  const callId = useCallStore((s) => voiceBarCallId(s, channelId, channel?.type))
  const [pinsOpen, setPinsOpen] = useState(false)
  return (
    <>
      <div className="flex min-w-0 flex-1 items-center gap-1">
        <MobileNavButton />
        <ChannelTitle channel={channel} fallback={serverName} />
      </div>
      {/* Canal 18+ ainda fechado: sem channelId, nem os tópicos nem as fixadas aparecem. */}
      {channelId && <TopicsButton channel={channel} />}
      <ChannelActions
        channelId={channelId}
        hasChat={hasChat(channel)}
        pinsOpen={pinsOpen}
        onTogglePins={() => setPinsOpen((v) => !v)}
        onClosePins={() => setPinsOpen(false)}
        invite={channelBarInvite(callId, canInvite)}
        onInviteServer={openInviteModal}
        canModerate={canModerate}
      />
      <MembersDrawerButton />
    </>
  )
}

export default ChannelBar
