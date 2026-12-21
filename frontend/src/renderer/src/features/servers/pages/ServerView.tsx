import { errorMessage } from '../../../shared/lib/errorMessage'
import { useEffect, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { useServerStore } from '../store/serverStore'
import { useMusicStore } from '../../music/store/musicStore'
import { useFriendStore } from '../../friends/store/friendStore'
import { useUIStore } from '../../../shared/store/uiStore'
import { showToast } from '../../../shared/store/toastStore'
import { useServerAccess } from '../hooks/useServerAccess'
import { useMemberPresenceFetch } from '../hooks/useMemberPresenceFetch'
import { chatPermissionsFor } from '../../chat/lib/chatPermissions'
import { Perm } from '../lib/permissions'
import {
  lastServerChannel,
  rememberServerChannel,
  resolveServerChannel
} from '../lib/serverChannel'
import ServerViewLayout, { ServerViewSkeleton } from '../components/ServerViewLayout'
import ProfileScope from '../../memberProfiles/components/ProfileScope'
import ServerRightPanel from '../components/ServerRightPanel'
import ServerThemeHost from '../../serverprofile/components/ServerThemeHost'
import VoiceChatPanel from '../../chat/components/VoiceChatPanel'
import { useServerRightColumn } from '../hooks/useServerRightColumn'
import ServerInviteModal from '../components/ServerInviteModal'
import ServerChannelContent from '../components/ServerChannelContent'
import { ChannelActions, ChannelTitle, ServerSearch } from '../components/ChannelHeaderParts'
import ServerMembersDrawer from '../components/ServerMembersDrawer'
import MobileNavButton from '../../navigation/components/MobileNavButton'
import MembersDrawerButton from '../../navigation/components/MembersDrawerButton'
import CollapsibleSearch from '../../chat/components/CollapsibleSearch'
import TopicsButton from '../../topics/components/TopicsButton'
import TopicDialogs from '../../topics/components/TopicDialogs'
import { TopicBar, TopicBody } from '../../topics/components/TopicView'
import { useOpenTopic, useTopicPlace } from '../../topics/hooks/useTopicView'
import { useTopicRedirect } from '../../topics/hooks/useTopicRedirect'
import { canCreateTopicIn } from '../../topics/lib/topicRules'

export function ServerView(): React.JSX.Element {
  const { id, channelId } = useParams<{ id: string; channelId: string }>()

  const currentServer = useServerStore((s) => s.currentServer)
  const access = useServerAccess()
  const channels = useServerStore((s) => s.channels)
  const loading = useServerStore((s) => s.loading)
  const selectServer = useServerStore((s) => s.selectServer)
  const fetchChannels = useServerStore((s) => s.fetchChannels)

  const loadFriends = useFriendStore((s) => s.loadAll)

  const openInviteModal = useUIStore((s) => s.openServerInviteModal)
  const closeInviteModal = useUIStore((s) => s.closeServerInviteModal)

  const [pinsOpen, setPinsOpen] = useState(false)
  const activeChannel = channels.find((c) => c.id === channelId)
  const isVoice = activeChannel?.type === 'voice'
  const { topicId, place } = useTopicPlace(id)
  const openTopic = useOpenTopic(topicId)
  const fullTopic = place === 'full'
  const resolving = useTopicRedirect(id, channelId)
  const { right, chatOverlay } = useServerRightColumn(
    id,
    isVoice ? channelId : undefined,
    place === 'panel'
  )

  useEffect(() => {
    return () => closeInviteModal()
  }, [closeInviteModal])

  useEffect(() => {
    if (id) {
      selectServer(id).catch((err) => {
        showToast.error(errorMessage(err, 'Falha ao carregar servidor.'))
      })
      fetchChannels(id)
      useMusicStore
        .getState()
        .loadPresence(id)
        .catch(() => {})
    }
  }, [id, selectServer, fetchChannels])

  // Guarda o canal de texto (ou fórum) aberto para voltar nele ao reabrir o servidor.
  useEffect(() => {
    setPinsOpen(false)
    if (!id || !channelId) return
    const ch = channels.find((c) => c.id === channelId && c.server_id === id)
    if (ch && ch.type !== 'voice') rememberServerChannel(id, channelId)
  }, [id, channelId, channels])

  useMemberPresenceFetch(id)

  useEffect(() => {
    loadFriends()
  }, [loadFriends])

  // currentServer ainda é o anterior no 1º render após clicar noutro servidor.
  if (loading || !currentServer || currentServer.id !== id) return <ServerViewSkeleton />

  // O que a pessoa pode no canal aberto; o servidor confere de novo ao gravar.
  const channelPerms = channelId ? access.channelPerms(channelId) : 0
  const chatPermissions = chatPermissionsFor(channelPerms)
  if (!channelId) {
    // Só canais deste servidor: `channels` ainda é o do anterior até a busca voltar.
    const target = resolveServerChannel(
      id ?? '',
      currentServer,
      channels,
      id ? lastServerChannel(id) : null
    )
    if (target) return <Navigate to={`/servers/${id}/channels/${target}`} replace />
  }

  return (
    <ProfileScope serverId={currentServer.id}>
      <ServerViewLayout
        right={right}
        bar={fullTopic ? (
          <TopicBar open={openTopic} full />
        ) : (
          <>
            <div className="flex min-w-0 flex-1 items-center gap-1">
              <MobileNavButton />
              <ChannelTitle channel={activeChannel} fallback={currentServer.name} />
            </div>
            <TopicsButton channel={activeChannel} />
            <ChannelActions
              channelId={channelId}
              hasChat={!isVoice && activeChannel?.type !== 'forum'}
              pinsOpen={pinsOpen}
              onTogglePins={() => setPinsOpen((v) => !v)}
              onClosePins={() => setPinsOpen(false)}
              // Com o tópico ao lado a barra é estreita; convidar continua no menu do servidor.
              canInvite={access.can(Perm.CREATE_INVITE) && right !== 'topic'}
              onInvite={openInviteModal}
              canModerate={chatPermissions.canModerate}
            />
            <MembersDrawerButton />
          </>
        )}
        search={
          <CollapsibleSearch>
            <ServerSearch server={currentServer} />
          </CollapsibleSearch>
        }
        content={fullTopic ? (
          <TopicBody open={openTopic} />
        ) : (
          <ServerChannelContent
            server={currentServer}
            channelId={channelId}
            channel={activeChannel}
            permissions={chatPermissions}
            canCreateTopic={canCreateTopicIn(activeChannel, channelPerms)}
            resolving={resolving}
          />
        )}
        rightPanel={
          <ServerRightPanel
            right={right}
            server={currentServer}
            channelId={channelId}
            topic={openTopic}
          />
        }
      >
        {/* Tela estreita: o chat da call é uma sobreposição em tela cheia. */}
        {chatOverlay && channelId && <VoiceChatPanel channelId={channelId} />}
        <ServerThemeHost serverId={currentServer.id} />
        <ServerInviteModal server={currentServer} />
        <ServerMembersDrawer server={currentServer} />
        <TopicDialogs />
      </ServerViewLayout>
    </ProfileScope>
  )
}

export default ServerView
