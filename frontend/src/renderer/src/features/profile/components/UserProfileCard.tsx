import router from '../../../app/router'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { useActivityStore } from '../../activity/store/activityStore'
import { activityOfPlayer, canJoinFromProfile } from '../../activity/lib/activityState'
import { useChatStore } from '../../chat/store/chatStore'
import { useFriendStore, useRelationship } from '../../friends/store/friendStore'
import { useLevelStore } from '../../levels/store/levelStore'
import { useBadgeStore } from '../../levels/store/badgeStore'
import { useProfileCardStore, type ProfileCardTarget } from '../store/profileCardStore'
import { useProfileStore } from '../store/profileStore'
import { useServerStore } from '../../servers/store/serverStore'
import { useSettingsStore } from '../../settings/store/settingsStore'
import { cardPlacementStyle } from '../lib/profileCard'
import { profileCardView } from '../lib/profileCardView'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { useModerationStore } from '../../call/store/moderationStore'
import { Perm } from '../../servers/lib/permissions'
import { isUserLive, liveTarget, type MyCall } from '../../call/lib/screenPreview'
import LevelBadge from '../../levels/components/LevelBadge'
import BadgeRow from '../../levels/components/BadgeRow'
import ProfileCardBody from './ProfileCardBody'
import ProfileCardFrame from './ProfileCardFrame'
import CardFooter from './card/CardFooter'
import CardInfo from './card/CardInfo'
import LiveExtras from './card/LiveExtras'
import { profileThemeLook, resolveProfileTheme } from '../lib/profileTheme'
import { useProfileCardData } from '../hooks/useProfileCardData'
import { useProfileCardPlacement } from '../hooks/useProfileCardPlacement'
import CardMemberProfileNotice from '../../memberProfiles/components/CardMemberProfileNotice'
import ProfileScope from '../../memberProfiles/components/ProfileScope'
import { useCardMemberProfile } from '../../memberProfiles/hooks/useCardMemberProfile'
import { openMemberProfileEditor } from '../../memberProfiles/store/profileEditorScopeStore'
import PersonalNotes from '../../personalNotes/components/PersonalNotes'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'

/** A chamada em que estou (para saber se dá para assistir a live da pessoa). */
function useMyCall(): MyCall {
  const status = useCallStore((s) => s.status)
  const callId = useCallStore((s) => s.callId)
  const type = useCallStore((s) => s.type)
  const channelId = useCallStore((s) => s.channelId)
  const screenSharers = useCallStore((s) => s.screenSharers)
  const availableScreens = useCallStore((s) => s.availableScreens)
  return { status, callId, type, channelId, screenSharers, availableScreens }
}

function ProfileCardContent({ target }: { target: ProfileCardTarget }): React.JSX.Element {
  const close = useProfileCardStore((s) => s.close)
  const me = useAuthStore((s) => s.user)
  const server = useServerStore((s) => s.currentServer)
  const member = useServerStore((s) => s.currentMembers.find((m) => m.user_id === target.userId))
  const roles = useServerStore((s) => s.roles)
  const channels = useServerStore((s) => s.channels)
  const online = useChatStore((s) => Boolean(s.presence[target.userId]))
  const knownStatus = useChatStore((s) => s.statuses[target.userId])
  const serverCalls = useCallStore((s) => s.serverCalls)
  const myCall = useMyCall()
  const level = useLevelStore((s) => s.levels[target.userId])
  const replayLevelUp = useLevelStore((s) => s.replayLevelUp)
  const relationship = useRelationship(target.userId)
  const profile = useProfileStore((s) => s.profiles[target.userId])
  const openSettings = useSettingsStore((s) => s.openSettings)
  const access = useServerAccess()
  const friendNickname = useFriendNicknameStore((s) => s.nicknames[target.userId])
  const friendName = useFriendStore((s) => s.friends.find((f) => f.id === target.userId)?.display_name)
  const askNickname = useModerationStore((s) => s.askNickname)
  // Os badges chegam depois e podem mudar a altura do cartão.
  const badgesLoaded = useBadgeStore((s) => Boolean(s.byUser[target.userId]))
  // Atividade da chamada em que a pessoa está jogando (só se for a minha call).
  const joinableActivity = useActivityStore((s) =>
    canJoinFromProfile(s, me?.id ?? null, target.userId) ? activityOfPlayer(s, target.userId) : null
  )
  const { mutual, profileSettled, mutualSettled } = useProfileCardData(target, relationship)
  const pathname = router.state.location.pathname
  const memberProfile = useCardMemberProfile(target.userId, server?.id, pathname)

  // Transmitindo agora: selo LIVE e, se dá para assistir, a prévia com o botão.
  const live = isUserLive(target.userId, myCall, serverCalls)
  const stream = liveTarget({
    userId: target.userId,
    meId: me?.id,
    call: myCall,
    serverCalls,
    canConnect: (channelId) => access.canInChannel(channelId, Perm.VIEW_CHANNEL | Perm.CONNECT)
  })
  const view = profileCardView({
    target,
    me,
    profile,
    member,
    server,
    roles,
    channels,
    serverCalls,
    pathname,
    canChangeNickname: access.canChangeNickname(target.userId),
    memberProfile: memberProfile.profile,
    globalView: memberProfile.showingGlobal,
    friendNickname,
    friendName,
    level,
    online,
    knownStatus,
    mutual,
    profileSettled,
    mutualSettled
  })
  // O perfil, os badges e o que temos em comum chegam depois e mudam a altura.
  const { ref, pos } = useProfileCardPlacement(target, close, [
    profile,
    me,
    mutual,
    badgesLoaded,
    profileSettled,
    mutualSettled,
    stream?.kind,
    stream?.callId,
    live,
    joinableActivity,
    relationship,
    memberProfile.showingGlobal
  ])
  const theme = resolveProfileTheme(view.card.profile_theme)
  const look = profileThemeLook(theme)

  const editProfile = (): void => {
    close()
    // Vendo o próprio perfil do servidor, o atalho edita ele.
    if (memberProfile.openServerId && memberProfile.profile) {
      openMemberProfileEditor(memberProfile.openServerId)
    } else openSettings('profiles')
  }

  const editNickname = (): void => {
    if (!server) return
    close()
    askNickname({
      serverId: server.id,
      userId: target.userId,
      name: view.nickname || view.card.display_name,
      nickname: view.nickname,
      displayName: view.card.display_name,
      self: view.isMe
    })
  }

  return (
    <ProfileScope serverId={memberProfile.scopeId}>
      <ProfileCardFrame
        ref={ref}
        look={look}
        effect={theme.effect}
        role="dialog"
        aria-label={`Perfil de ${view.shownName}`}
        style={cardPlacementStyle(pos)}
        className="z-[60] text-ds-sm text-normal shadow-2xl"
      >
        {/* Janela baixa (ou o teclado do celular aberto): o cartão rola. No meu, o
            menu de status abre para fora e seria cortado. */}
        <div className={view.isMe ? undefined : 'max-h-[calc(100dvh-1.25rem)] overflow-y-auto rounded-[inherit]'}>
          <ProfileCardBody
            profile={view.card}
            surface={look.surface}
            status={view.status}
            isMe={view.isMe}
            fallbackBanner={view.fallbackBanner}
            avatarFallbackClassName={view.role.avatar}
            badge={
              <LevelBadge
                userId={target.userId}
                size="md"
                onClick={() => replayLevelUp(target.userId, view.card.display_name)}
              />
            }
            badges={
              <BadgeRow
                userId={target.userId}
                name={view.card.display_name}
                avatarUrl={view.card.avatar_url}
                onOpen={close}
              />
            }
            onEditProfile={view.isMe ? editProfile : undefined}
            loading={view.profileLoading}
          >
            <CardMemberProfileNotice card={memberProfile} />
            <LiveExtras
              target={target}
              stream={stream}
              joinableActivity={joinableActivity}
              name={view.actionName}
              channels={channels}
              close={close}
            />
            <CardInfo
              info={view.info}
              live={live}
              look={{ background: theme.background_colors, ink: look.ink }}
              inServer={view.inServer}
              isServerOwner={view.isServerOwner}
              memberRoles={view.memberRoles}
            />
            {!view.isMe && !view.isBot && (
              <PersonalNotes key={target.userId} userId={target.userId} friend={relationship === 'friend'} />
            )}
            <CardFooter
              view={view}
              userId={target.userId}
              close={close}
              onEditProfile={editProfile}
              onEditNickname={editNickname}
            />
          </ProfileCardBody>
        </div>
      </ProfileCardFrame>
    </ProfileScope>
  )
}

/**
 * Perfil da pessoa, como no Discord: abre ao clicar nela na lista de membros,
 * no canal de voz ou (o próprio) na barra de baixo. Mostra banner, nota, Sobre
 * mim, links, cargo, nível e se está em call. No próprio perfil, a foto leva
 * ao editor e há o menu de status.
 */
function UserProfileCard(): React.JSX.Element | null {
  const target = useProfileCardStore((s) => s.target)
  return target ? <ProfileCardContent target={target} /> : null
}

export default UserProfileCard
