import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useNow } from '../../../shared/hooks/useNow'
import { ServerRailSkeleton } from '../../../shared/ui/skeleton/layouts'
import { useServersVoiceActivity } from '../../call/hooks/useServersVoiceActivity'
import { voiceServerId, type VoiceMember } from '../../call/lib/voiceServer'
import { useCallStore } from '../../call/store/callStore'
import { useChatStore } from '../../chat/store/chatStore'
import { usePendingCountsStore } from '../../joinrequests/store/pendingCountsStore'
import { isMutedNow, type NotifySettings } from '../../notifications/lib/notificationMute'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import type { Server } from '../api/servers'
import { useServerRailDrag, type ServerRailDrag } from '../hooks/useServerRailDrag'
import type { MenuPoint } from '../lib/menuPoint'
import {
  folderRailView,
  reconcileRailLayout,
  resolveRailEntries,
  type ResolvedRailEntry,
  type ResolvedRailFolder
} from '../lib/serverRailLayout'
import { serverRailView, type ServerRailView } from '../lib/serverRailView'
import { useServerLayoutStore } from '../store/serverLayoutStore'
import { useServerStore } from '../store/serverStore'
import ServerFolderItem from './ServerFolderItem'
import ServerFolderModal from './ServerFolderModal'
import ServerRailContextMenu, { type RailContextTarget } from './ServerRailContextMenu'
import { ServerRailDragGhost } from './ServerRailDragGhost'
import ServerRailItem from './ServerRailItem'

interface RailItemEnv {
  pathname: string
  voiceSrvId: string | null
  voiceActivity: Map<string, VoiceMember[]>
  unreadByServer: Record<string, number>
  mentionsByServer: Record<string, number>
  requestsByServer: Record<string, number>
  notifyServers: Record<string, NotifySettings>
  now: number
  drag: ServerRailDrag
  navigate: (path: string) => void
  openMenu: (target: RailContextTarget) => void
}

function buildServerView(srv: Server, env: RailItemEnv): { isActive: boolean; view: ServerRailView; people?: VoiceMember[] } {
  const isActive = env.pathname === `/servers/${srv.id}`
  if (srv.suspended_at) {
    return { isActive, view: { dimmed: !isActive, badge: 0, voice: null, requests: 0 } }
  }
  const people = env.voiceActivity.get(srv.id)
  const view = serverRailView({
    muted: isMutedNow(env.notifyServers[srv.id], env.now),
    isActive,
    mentions: env.mentionsByServer[srv.id],
    unread: env.unreadByServer[srv.id],
    inMyCall: srv.id === env.voiceSrvId,
    hasCall: people !== undefined,
    requests: env.requestsByServer[srv.id]
  })
  return { isActive, view, people }
}

function renderFolderEntry(
  folder: ResolvedRailFolder,
  topIndex: number,
  collapsed: boolean,
  onToggle: () => void,
  env: RailItemEnv
): React.JSX.Element {
  const memberStates = folder.servers.map((srv) => ({ srv, ...buildServerView(srv, env) }))
  const anyActive = memberStates.some((m) => m.isActive)
  const view = folderRailView(
    memberStates.map((m) => m.view),
    anyActive
  )
  const folderSource = { kind: 'folder' as const, folderId: folder.id }
  const openFolderMenu = (point: MenuPoint): void =>
    env.openMenu({ kind: 'folder', folderId: folder.id, name: folder.name, ...point })

  return (
    <ServerFolderItem
      key={folder.id}
      name={folder.name}
      servers={folder.servers}
      collapsed={collapsed}
      anyActive={anyActive}
      view={view}
      dragging={env.drag.isDragging(folderSource)}
      isAnyDragging={env.drag.drag !== null}
      dropZone={env.drag.topZone(topIndex)}
      shiftPx={env.drag.topShift(folder.id)}
      entryProps={env.drag.entryProps('folder', folder.id, topIndex, collapsed)}
      headerDragProps={env.drag.folderHeaderDragProps(folder.id, openFolderMenu)}
      onToggle={onToggle}
      onContextMenu={openFolderMenu}
    >
      {memberStates.map(({ srv, isActive, view: srvView, people }, memberIdx) => {
        const openSrvMenu = (point: MenuPoint): void =>
          env.openMenu({ kind: 'server', serverId: srv.id, name: srv.name, ...point })
        return (
          <ServerRailItem
            key={srv.id}
            name={srv.name}
            iconUrl={srv.icon_url}
            isActive={isActive}
            suspended={Boolean(srv.suspended_at)}
            view={srvView}
            people={people}
            dragging={env.drag.isDragging({ kind: 'server', serverId: srv.id, folderId: folder.id })}
            isAnyDragging={env.drag.drag !== null}
            dropZone={env.drag.folderMemberZone(folder.id, memberIdx)}
            shiftPx={env.drag.memberShift(srv.id)}
            dragProps={env.drag.folderMemberDragProps(folder.id, memberIdx, srv.id, openSrvMenu)}
            onOpen={() => env.navigate(`/servers/${srv.id}`)}
            onContextMenu={openSrvMenu}
          />
        )
      })}
    </ServerFolderItem>
  )
}

function resolveGhostContent(
  entries: readonly ResolvedRailEntry[],
  servers: readonly Server[],
  drag: ServerRailDrag['drag']
): { server?: Server; folderServers?: Server[] } {
  if (!drag) return {}
  if (drag.kind === 'server') {
    return { server: servers.find((s) => s.id === drag.serverId) }
  }
  const folder = entries.find((e) => e.kind === 'folder' && e.id === drag.folderId)
  return { folderServers: folder?.kind === 'folder' ? folder.servers : [] }
}

/** Lista rolável dos servidores e pastas do usuário, com arrasto por ponteiro, selos de não lidas, voz e hover. */
function ServerRailList(): React.JSX.Element {
  const location = useLocation()
  const navigate = useNavigate()
  const [menuTarget, setMenuTarget] = useState<RailContextTarget | null>(null)

  const servers = useServerStore((s) => s.servers)
  const serversLoaded = useServerStore((s) => s.serversLoaded)
  const layoutItems = useServerLayoutStore((s) => s.items)
  const collapsedFolders = useServerLayoutStore((s) => s.collapsedFolders)
  const toggleFolder = useServerLayoutStore((s) => s.toggleFolder)
  const voiceSrvId = useCallStore((s) => voiceServerId(s))
  const voiceActivity = useServersVoiceActivity(servers.map((srv) => srv.id))
  const unreadByServer = useChatStore((s) => s.unreadByServer)
  const mentionsByServer = useChatStore((s) => s.mentionsByServer)
  const requestsByServer = usePendingCountsStore((s) => s.counts)
  const notifyServers = useNotifySettingsStore((s) => s.servers)
  const now = useNow()

  const reconciledItems = reconcileRailLayout(layoutItems, servers)
  const entries = resolveRailEntries(layoutItems, servers)
  const drag = useServerRailDrag(reconciledItems, {
    onDragStart: () => setMenuTarget(null)
  })
  const ghostContent = resolveGhostContent(entries, servers, drag.drag)

  const env: RailItemEnv = {
    pathname: location.pathname,
    voiceSrvId,
    voiceActivity,
    unreadByServer,
    mentionsByServer,
    requestsByServer,
    notifyServers,
    now,
    drag,
    navigate,
    openMenu: setMenuTarget
  }

  return (
    <>
      <div
        data-dnd="rail-list"
        className="relative -my-1 flex min-h-0 w-full flex-col items-center gap-2 overflow-y-auto no-scrollbar py-2"
      >
        {!serversLoaded && servers.length === 0 && <ServerRailSkeleton />}
        {entries.map((entry, topIndex) => {
          if (entry.kind === 'folder') {
            const effectivelyCollapsed =
              Boolean(collapsedFolders[entry.id]) && !drag.isPeeked(entry.id)
            return renderFolderEntry(
              entry,
              topIndex,
              effectivelyCollapsed,
              () => toggleFolder(entry.id),
              env
            )
          }
          const srv = entry.server
          const { isActive, view, people } = buildServerView(srv, env)
          const srvSource = { kind: 'server' as const, serverId: srv.id, folderId: null }
          const openSrvMenu = (point: MenuPoint): void =>
            setMenuTarget({ kind: 'server', serverId: srv.id, name: srv.name, ...point })
          return (
            <ServerRailItem
              key={srv.id}
              name={srv.name}
              iconUrl={srv.icon_url}
              isActive={isActive}
              suspended={Boolean(srv.suspended_at)}
              view={view}
              people={people}
              dragging={drag.isDragging(srvSource)}
              isAnyDragging={drag.drag !== null}
              dropZone={drag.topZone(topIndex)}
              shiftPx={drag.topShift(srv.id)}
              dragProps={{
                ...drag.entryProps('server', srv.id, topIndex),
                ...drag.serverTopDragProps(srv.id, openSrvMenu)
              }}
              onOpen={() => navigate(`/servers/${srv.id}`)}
              onContextMenu={openSrvMenu}
            />
          )
        })}
      </div>
      <p role="status" className="sr-only">
        {drag.announcement}
      </p>
      {drag.drag && (
        <ServerRailDragGhost
          drag={drag.drag}
          actionKind={drag.actionKind}
          server={ghostContent.server}
          folderServers={ghostContent.folderServers}
          attach={drag.attachGhost}
        />
      )}
      <ServerRailContextMenu
        target={menuTarget}
        items={reconciledItems}
        onClose={() => setMenuTarget(null)}
      />
      <ServerFolderModal servers={servers} reconciledItems={reconciledItems} />
    </>
  )
}

export default ServerRailList
