import { useEffect, useState, type ReactNode } from 'react'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { useAuthStore } from '../../../auth/store/authStore'
import { EventsSheet } from '../../../events/components/EventsSheet'
import { ReportServerSheet } from '../../../reports/components/ReportServerSheet'
import { ServerLevelDetails } from '../../../serverlevel/components/ServerLevelDetails'
import type { Server } from '../../api/servers'
import { useEventRooms } from '../../hooks/useEventRooms'
import type { ServerMenuPanel } from '../../hooks/useServerMenuActions'
import { nicknameNames } from '../../lib/memberSettings'
import { serverDisplayName } from '../../lib/serverNames'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServersStore } from '../../store/serversStore'
import { InviteSheet } from '../invite/InviteSheet'
import { NicknameSheet } from '../moderation/NicknameSheet'
import { DeleteServerSheet, LeaveServerSheet } from './LeaveServerSheet'
import { MuteDurations } from './MuteItem'
import { ServerMenuItems } from './ServerMenuItems'

interface PanelProps {
  server: Server
  onBack: () => void
  onClose: () => void
}

function OwnNickname({ server, onClose }: PanelProps) {
  const meId = useAuthStore((s) => s.user?.id)
  const me = useServerMembersStore((s) => s.byServer[server.id]?.find((m) => m.user_id === meId))
  if (!me) return null
  const name = serverDisplayName(me, me)
  return <NicknameSheet target={{ serverId: server.id, userId: me.user_id, name, ...nicknameNames(me, name), self: true }} onClose={onClose} />
}

function ServerEvents({ server, onClose }: PanelProps) {
  return <EventsSheet serverId={server.id} {...useEventRooms(server.id, onClose)} onClose={onClose} />
}

const PANELS: Record<Exclude<ServerMenuPanel, 'menu'>, (props: PanelProps) => ReactNode> = {
  mute: ({ server, ...rest }) => <MuteDurations serverId={server.id} {...rest} />,
  level: ({ server, onBack, onClose }) => (
    <ModalSheet title="Nível do servidor" onClose={onClose} onBack={onBack}>
      <ServerLevelDetails serverId={server.id} />
    </ModalSheet>
  ),
  invite: ({ server, onClose }) => <InviteSheet serverId={server.id} serverName={server.name} onClose={onClose} />,
  events: (props) => <ServerEvents {...props} />,
  nickname: (props) => <OwnNickname {...props} />,
  report: ({ server, onClose }) => <ReportServerSheet server={server} onClose={onClose} />,
  leave: ({ server, onClose }) => <LeaveServerSheet server={server} onClose={onClose} />,
  delete: ({ server, onClose }) => <DeleteServerSheet server={server} onClose={onClose} />
}

/**
 * Os dois menus do servidor do desktop: o do nome (ServerHeaderMenu) e, com `moveItems`, o do ícone no trilho
 * (ServerRailMenu), que vale também para um servidor que não está aberto.
 */
export function ServerMenuSheet({ server, moveItems, onClose }: { server: Server; moveItems?: ReactNode; onClose: () => void }) {
  const [panel, setPanel] = useState<ServerMenuPanel>('menu')
  // "Marcar como lido" e os eventos precisam dos canais, e este servidor pode nunca ter sido aberto.
  const needsChannels = useServersStore((s) => s.channelsByServer[server.id] === undefined)
  useEffect(() => {
    if (needsChannels) void useServersStore.getState().loadChannels(server.id)
  }, [needsChannels, server.id])
  if (panel !== 'menu') return PANELS[panel]({ server, onBack: () => setPanel('menu'), onClose })
  return <ServerMenuItems server={server} moveItems={moveItems} onPanel={setPanel} onClose={onClose} />
}
