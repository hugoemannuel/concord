import { useRef } from 'react'
import { useParams } from 'react-router-dom'
import { useAuthStore } from '../../auth/store/authStore'
import type { Channel, ChannelType } from '../api/channels'
import type { Server } from '../api/servers'
import ProfileScope from '../../memberProfiles/components/ProfileScope'
import { useServerStore } from '../store/serverStore'
import { useChannelSidebarStore } from '../store/channelSidebarStore'
import { useServerAccess } from '../hooks/useServerAccess'
import { useChannelMenuDismiss } from '../hooks/useChannelMenuDismiss'
import { useServerCallsSync } from '../hooks/useServerCallsSync'
import { useJoinVoiceChannel } from '../hooks/useJoinVoiceChannel'
import { useCategories } from '../hooks/useCategories'
import type { PlacedChannel } from '../hooks/useSidebarLayout'
import { Perm } from '../lib/permissions'
import type { ServerAccess } from '../lib/serverAccess'
import { canOpenChannelMenu, sidebarSections, type SidebarSections } from '../lib/channelSidebar'
import { categoryMenuMove } from '../lib/categoryLayout'
import { useChannelAreaMenu } from '../hooks/useChannelAreaMenu'
import SidebarFooter from '../../../app/SidebarFooter'
import ResizeHandle from '../../../shared/ui/ResizeHandle'
import { useResizableWidth } from '../../../shared/hooks/useResizableWidth'
import ServerHeaderMenu from './ServerHeaderMenu'
import { ChannelMenuButton, ChannelMenuHost } from './ChannelMenu'
import TextChannelRow from './TextChannelRow'
import VoiceChannelRow from './VoiceChannelRow'
import SidebarDialogs from './SidebarDialogs'
import { CategoryPanel, type MoveChannel } from './CategoryPanel'
import { SidebarAreaMenu } from './SidebarAreaMenu'
import SidebarTopics from '../../topics/components/SidebarTopics'
import { useServerTopicsSync } from '../../topics/hooks/useServerTopicsSync'
import PendingRequestsRow from '../../joinrequests/components/PendingRequestsRow'
import ServerMatchesSection from '../../salinhasEmJogo/components/ServerMatchesSection'

/** O que as linhas de canal das duas seções compartilham. */
interface ChannelListProps {
  serverId: string
  sections: SidebarSections
  access: ServerAccess
  /** Mover para cima/baixo no menu (entre os vizinhos do grupo do canal). */
  move: (type: ChannelType, from: number, to: number) => void
  menuRef: React.Ref<HTMLDivElement>
  categoryControls?: React.ReactNode
}

/** Menu do canal: "•••", botão direito e o próprio menu (cada item se esconde sem permissão). */
function useChannelMenuProps(
  { serverId, sections, access, move, menuRef, categoryControls }: ChannelListProps,
  ch: Channel,
  type: ChannelType
): {
  canOpen: boolean
  onContextMenu?: (e: React.MouseEvent) => void
  menu: React.ReactNode
} {
  const openMenu = useChannelSidebarStore((s) => s.openMenu)
  const canOpen = canOpenChannelMenu(
    ch,
    access.can(Perm.MANAGE_CHANNELS),
    access.canInChannel(ch.id, Perm.MANAGE_ROLES),
    access.can(Perm.CREATE_INVITE)
  )
  return {
    canOpen,
    // Botão direito no canal abre o mesmo menu do "•••".
    onContextMenu: canOpen
      ? (e) => {
          e.preventDefault()
          openMenu(ch.id)
        }
      : undefined,
    menu: (
      <ChannelMenuHost
        serverId={serverId}
        channel={ch}
        section={sections[type]}
        primaryId={sections.primaryId}
        access={access}
        move={move}
        menuRef={menuRef}
        categoryControls={categoryControls}
      />
    )
  }
}

function TextChannelItem({
  list,
  ch
}: {
  list: ChannelListProps
  ch: Channel
}): React.JSX.Element {
  // Com um tópico aberto, o destaque é a linha dele.
  const { channelId, topicId } = useParams<{ channelId: string; topicId: string }>()
  // A seção é a mesma: subir e descer andam pelo grupo inteiro (ver renderChannel).
  const menu = useChannelMenuProps(list, ch, 'text')
  return (
    <TextChannelRow
      serverId={list.serverId}
      channel={ch}
      active={ch.id === channelId && !topicId}
      isPrivate={list.access.isPrivate(ch.id)}
      isPrimary={ch.id === list.sections.primaryId}
      onContextMenu={menu.onContextMenu}
      menuButton={menu.canOpen ? <ChannelMenuButton channelId={ch.id} /> : undefined}
      menu={menu.menu}
    />
  )
}

function VoiceChannelItem({
  list,
  ch,
  onJoin
}: {
  list: ChannelListProps
  ch: Channel
  onJoin: (ch: Channel) => void
}): React.JSX.Element {
  const menu = useChannelMenuProps(list, ch, 'voice')
  return (
    <VoiceChannelRow
      channel={ch}
      access={list.access}
      onJoin={() => onJoin(ch)}
      onContextMenu={menu.onContextMenu}
      renderMenuButton={
        menu.canOpen
          ? (onHover) => <ChannelMenuButton channelId={ch.id} onHover={onHover} />
          : undefined
      }
      menu={menu.menu}
    />
  )
}

/** A lista de canais do servidor aberto: os soltos e as categorias. */
function ChannelLists({
  server,
  access
}: {
  server: Server | null
  access: ServerAccess
}): React.JSX.Element {
  const serverId = server?.id ?? ''
  const channels = useServerStore((s) => s.channels)
  const loadedFor = useServerStore((s) => s.channelsLoadedFor)
  const userId = useAuthStore((s) => s.user?.id ?? '')
  const openCreate = useChannelSidebarStore((s) => s.openCreate)
  const menuRef = useRef<HTMLDivElement>(null)
  useChannelMenuDismiss(menuRef)
  const sections = sidebarSections(server, channels, loadedFor)
  const canManage = access.can(Perm.MANAGE_CHANNELS)
  const categories = useCategories(serverId, channels.map((channel) => channel.id).join(','))
  const onJoin = useJoinVoiceChannel(access, server?.id)
  const areaMenu = useChannelAreaMenu()
  const renderChannel = (
    ch: Channel,
    group: PlacedChannel[],
    categoryControls: React.ReactNode,
    moveChannel: MoveChannel
  ): React.ReactNode => {
    // A lista é uma só, de texto e voz: subir e descer andam pelo grupo inteiro.
    const groupedSections = { ...sections, text: group, voice: group }
    const list: ChannelListProps = {
      serverId, access, menuRef, categoryControls, sections: groupedSections,
      move: (_type, from, to) => {
        const step = categoryMenuMove(group, from, to)
        if (step) moveChannel(step)
      }
    }
    if (ch.type === 'voice') return <VoiceChannelItem list={list} ch={ch} onJoin={onJoin} />
    return (
      <>
        <TextChannelItem list={list} ch={ch} />
        <SidebarTopics channel={ch} />
      </>
    )
  }
  const ready = sections.ready && (categories.layout !== null || categories.failed)
  return (
    <div data-dnd="list" {...areaMenu.areaProps} className="flex-1 overflow-y-auto overscroll-contain px-2 py-3">
      {serverId && <ServerMatchesSection serverId={serverId} />}
      <CategoryPanel serverId={serverId} userId={userId} layout={categories.layout} channels={ready ? channels : []} ready={ready}
        canManage={canManage && Boolean(serverId)} canManageRoles={access.can(Perm.MANAGE_ROLES)} run={categories.run} saveLayout={categories.saveLayout}
        onCreateChannel={openCreate}
        renderChannel={renderChannel} />
      {areaMenu.point && serverId && <SidebarAreaMenu serverId={serverId} access={access} point={areaMenu.point} onClose={areaMenu.close} />}
    </div>
  )
}

/** Barra de canais do servidor: cabeçalho com o menu, canais de texto e de voz e o rodapé. */
export function ServerSidebar(): React.JSX.Element {
  const server = useServerStore((s) => s.currentServer)
  // Quem pode o quê vem dos cargos; o servidor confere de novo a cada ação.
  const access = useServerAccess()
  // Mesma preferência de largura na barra de canais e na de DMs/amigos.
  const sidebar = useResizableWidth('channels')
  // A sala do servidor (eventos, menções, não lidas) é assinada pela
  // ServerRail para todos os servidores — sair desta tela não a cancela.
  useServerCallsSync(server?.id)
  useServerTopicsSync(server?.id)

  return (
    <>
      {/* z-10: a alça de redimensionar passa um pouco da borda, sobre o conteúdo. */}
      <ProfileScope serverId={server?.id}>
        <aside
          style={sidebar.panelStyle}
          className="relative z-10 flex h-full shrink-0 flex-col border-r border-subtle bg-secondary backdrop-blur-2xl"
        >
          <ResizeHandle {...sidebar.handleProps} />
          <ServerHeaderMenu server={server} access={access} />
          {server && <PendingRequestsRow serverId={server.id} />}
          <ChannelLists server={server} access={access} />
          {/* "Voz conectada" na chamada + a barra do usuário (igual em todas as telas) */}
          <SidebarFooter />
        </aside>
      </ProfileScope>
      {server && <SidebarDialogs server={server} />}
    </>
  )
}

export default ServerSidebar
