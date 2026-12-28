import { errorMessage } from '../../../shared/lib/errorMessage'
import { useEffect } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import type { Server } from '../api/servers'
import { useServerStore } from '../store/serverStore'
import { useMusicStore } from '../../music/store/musicStore'
import { useFriendStore } from '../../friends/store/friendStore'
import { useUIStore } from '../../../shared/store/uiStore'
import { showToast } from '../../../shared/store/toastStore'
import { useServerAccess } from '../hooks/useServerAccess'
import { useMemberPresenceFetch } from '../hooks/useMemberPresenceFetch'
import { chatPermissionsFor } from '../../chat/lib/chatPermissions'
import { Perm } from '../lib/permissions'
import type { Channel } from '../api/channels'
import {
  landingPath,
  rememberVisited
} from '../lib/serverChannel'
import ServerViewLayout, { ServerViewSkeleton } from '../components/ServerViewLayout'
import SuspendedServerView from '../components/SuspendedServerView'
import ProfileScope from '../../memberProfiles/components/ProfileScope'
import ServerRightPanel from '../components/ServerRightPanel'
import BoasVindasHost from '../../boasvindas/components/BoasVindasHost'
import OfficialArrival from '../../oficial/components/OfficialArrival'
import ServerThemeHost from '../../serverprofile/components/ServerThemeHost'
import VoiceChatPanel from '../../chat/components/VoiceChatPanel'
import { useServerRightColumn } from '../hooks/useServerRightColumn'
import ServerInviteModal from '../components/ServerInviteModal'
import ServerChannelContent from '../components/ServerChannelContent'
import { ServerSearch } from '../components/ChannelHeaderParts'
import ChannelBar from '../components/ChannelBar'
import AgeGate from '../../agegate/components/AgeGate'
import { useReadableRoom } from '../hooks/useReadableRoom'
import ServerMembersDrawer from '../components/ServerMembersDrawer'
import CollapsibleSearch from '../../chat/components/CollapsibleSearch'
import TopicDialogs from '../../topics/components/TopicDialogs'
import { TopicBar, TopicPane } from '../../topics/components/TopicView'
import { useOpenTopic } from '../../topics/hooks/useTopicView'
import { useTopicFocus } from '../../topics/hooks/useTopicFocus'
import { useTopicRedirect } from '../../topics/hooks/useTopicRedirect'
import { canCreateTopicIn } from '../../topics/lib/topicRules'

/**
 * O fórum fica montado por trás do post em tela cheia: ao voltar, a rolagem, a busca
 * e o filtro estão como a pessoa deixou. O chat do canal, não: escondido, contaria como visto.
 */
const keepsChannel = (channel: Channel | undefined, fullTopic: boolean): boolean =>
  !fullTopic || channel?.type === 'forum'

function ActiveServerView({
  server,
  channelId
}: {
  server: Server
  channelId?: string
}): React.JSX.Element {
  const access = useServerAccess()
  const channels = useServerStore((s) => s.channels)
  const fetchChannels = useServerStore((s) => s.fetchChannels)
  const closeInviteModal = useUIStore((s) => s.closeServerInviteModal)

  const activeChannel = channels.find((c) => c.id === channelId)
  const isVoice = activeChannel?.type === 'voice'
  const { gate, readableId, topicId, place } = useReadableRoom(server.id, channelId, activeChannel)
  const openTopic = useOpenTopic(topicId)
  const fullTopic = place === 'full'
  const resolving = useTopicRedirect(server.id, channelId)
  useTopicFocus(topicId, place)
  const { right, chatOverlay } = useServerRightColumn(
    server.id,
    isVoice ? readableId : undefined,
    place === 'panel'
  )

  useEffect(() => () => closeInviteModal(), [closeInviteModal])

  useEffect(() => {
    fetchChannels(server.id)
    useMusicStore
      .getState()
      .loadPresence(server.id)
      .catch(() => {})
  }, [server.id, fetchChannels])

  // Guarda o canal de texto (ou fórum) aberto para voltar nele ao reabrir o servidor.
  useEffect(() => {
    if (channelId) rememberVisited(server.id, channelId, channels)
  }, [server.id, channelId, channels])

  useMemberPresenceFetch(server.id)

  // O que a pessoa pode no canal aberto; o servidor confere de novo ao gravar.
  const channelPerms = channelId ? access.channelPerms(channelId) : 0
  const chatPermissions = chatPermissionsFor(channelPerms)
  const landing = channelId ? null : landingPath(server, channels)
  if (landing) return <Navigate to={landing} replace />

  return (
    <ProfileScope serverId={server.id}>
      <ServerViewLayout
        right={right}
        bar={fullTopic ? (
          <TopicBar open={openTopic} full />
        ) : (
          <ChannelBar
            key={channelId}
            serverName={server.name}
            channelId={readableId}
            channel={activeChannel}
            // Com o tópico ao lado a barra é estreita; convidar continua no menu do servidor.
            canInvite={access.can(Perm.CREATE_INVITE) && right !== 'topic'}
            canModerate={chatPermissions.canModerate}
          />
        )}
        search={
          <CollapsibleSearch>
            <ServerSearch server={server} />
          </CollapsibleSearch>
        }
        content={
          <AgeGate serverId={server.id} view={gate}>
            {keepsChannel(activeChannel, fullTopic) && (
              <ServerChannelContent
                server={server}
                channelId={channelId}
                channel={activeChannel}
                permissions={chatPermissions}
                canCreateTopic={canCreateTopicIn(activeChannel, channelPerms)}
                resolving={resolving}
              />
            )}
          </AgeGate>
        }
        rightPanel={<ServerRightPanel right={right} server={server} channelId={channelId} />}
        topic={topicId && <TopicPane open={openTopic} full={fullTopic} />}
        fullTopic={fullTopic}
      >
        {/* Tela estreita: o chat da call é uma sobreposição em tela cheia. */}
        {chatOverlay && channelId && <VoiceChatPanel channelId={channelId} />}
        <ServerThemeHost serverId={server.id} />
        <OfficialArrival server={server}>
          <BoasVindasHost server={server} />
        </OfficialArrival>
        <ServerInviteModal server={server} />
        <ServerMembersDrawer server={server} />
        <TopicDialogs serverId={server.id} />
      </ServerViewLayout>
    </ProfileScope>
  )
}

export function ServerView(): React.JSX.Element {
  const { id, channelId } = useParams<{ id: string; channelId: string }>()
  const currentServer = useServerStore((s) => s.currentServer)
  const loading = useServerStore((s) => s.loading)
  const selectServer = useServerStore((s) => s.selectServer)
  const loadFriends = useFriendStore((s) => s.refresh)

  useEffect(() => {
    if (!id) return
    selectServer(id).catch((err) => {
      showToast.error(errorMessage(err, 'Falha ao carregar servidor.'))
    })
  }, [id, selectServer])

  useEffect(() => {
    loadFriends()
  }, [loadFriends])

  // currentServer ainda é o anterior no 1º render após clicar noutro servidor.
  if (loading || !currentServer || currentServer.id !== id) return <ServerViewSkeleton />
  if (currentServer.suspended_at) return <SuspendedServerView server={currentServer} />
  return <ActiveServerView server={currentServer} channelId={channelId} />
}

export default ServerView
