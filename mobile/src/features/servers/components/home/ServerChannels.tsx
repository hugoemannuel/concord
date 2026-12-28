import { useEffect } from 'react'
import { afterRules } from '../../../boasvindas/lib/afterRules'
import { useWelcomeLoad } from '../../../boasvindas/hooks/useWelcomeLoad'
import { useVoiceRoster } from '../../../call/hooks/useVoiceRoster'
import type { Channel } from '../../api/channels'
import type { Server } from '../../api/servers'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { Perm } from '../../lib/permissions'
import { useChannelEditorStore } from '../../store/channelEditorStore'
import { useServersStore } from '../../store/serversStore'
import { ChannelList } from '../ChannelList'

interface ServerChannelsProps {
  server: Server
  onOpenMenu: () => void
  onOpenChannel: (channel: Channel) => void
  onJoinVoice: (channel: Channel) => void
}

/** Os canais do servidor aberto: carrega, segue quem está na voz e liga os menus. */
export function ServerChannels({ server, onOpenMenu, onOpenChannel, onJoinVoice }: ServerChannelsProps) {
  const channels = useServersStore((s) => s.channelsByServer[server.id])
  const layout = useServersStore((s) => s.layoutByServer[server.id])
  const error = useServersStore((s) => s.channelsError[server.id] === true)
  const loadChannels = useServersStore((s) => s.loadChannels)
  const openEditor = useChannelEditorStore((s) => s.open)
  const canManageChannels = useServerSettingsAccess(server.id).can(Perm.MANAGE_CHANNELS)
  const voiceMembers = useVoiceRoster(server.id)
  useWelcomeLoad(server.id)

  const missing = channels === undefined
  useEffect(() => {
    if (missing) void loadChannels(server.id)
  }, [server.id, missing, loadChannels])

  return (
    <ChannelList
      serverId={server.id}
      serverName={server.name}
      onOpenMenu={onOpenMenu}
      onLongPressChannel={(channel) => openEditor({ kind: 'channel-menu', serverId: server.id, channel })}
      onLongPressCategory={canManageChannels ? (category) => openEditor({ kind: 'category-menu', serverId: server.id, category }) : undefined}
      channels={channels ?? NO_CHANNELS}
      layout={layout}
      error={error}
      loading={missing}
      voiceMembers={voiceMembers}
      onOpenChannel={onOpenChannel}
      onJoinVoice={(channel) => afterRules(server.id, () => onJoinVoice(channel))}
      onRetry={() => loadChannels(server.id)}
    />
  )
}

const NO_CHANNELS: Channel[] = []
