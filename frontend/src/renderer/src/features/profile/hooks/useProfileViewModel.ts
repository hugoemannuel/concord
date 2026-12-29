import router from '../../../app/router'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { useActivityStore } from '../../activity/store/activityStore'
import { activityOfPlayer, canJoinFromProfile } from '../../activity/lib/activityState'
import { useChatStore } from '../../chat/store/chatStore'
import { useFriendStore, useRelationship } from '../../friends/store/friendStore'
import { useLevelStore } from '../../levels/store/levelStore'
import { useBadgeStore } from '../../levels/store/badgeStore'
import { useProfileStore } from '../store/profileStore'
import { useServerStore } from '../../servers/store/serverStore'
import { useSettingsStore } from '../../settings/store/settingsStore'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { useModerationStore } from '../../call/store/moderationStore'
import { Perm, combine } from '../../servers/lib/permissions'
import { isUserLive, liveTarget, type MyCall } from '../../call/lib/screenPreview'
import { profileCardView, type ProfileViewTarget } from '../lib/profileCardView'
import { profileThemeLook, resolveProfileTheme } from '../lib/profileTheme'
import { useProfileCardData } from './useProfileCardData'
import { useCardMemberProfile } from '../../memberProfiles/hooks/useCardMemberProfile'
import { openMemberProfileEditor } from '../../memberProfiles/store/profileEditorScopeStore'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { noteScopeFromCard } from '../lib/noteEditor'
import { resetMyServerNote, saveMyNote } from '../store/meActions'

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

/** Dados, tema e ações compartilhados pelo cartão flutuante e pela tela de perfil completo. */
export function useProfileViewModel(target: ProfileViewTarget, close: () => void) {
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
  const pendingUsername = useFriendStore((s) => s.pending.find((p) => p.user_id === target.userId)?.username)
  const askNickname = useModerationStore((s) => s.askNickname)
  const badgesLoaded = useBadgeStore((s) => Boolean(s.byUser[target.userId]))
  const joinableActivity = useActivityStore((s) =>
    canJoinFromProfile(s, me?.id ?? null, target.userId) ? activityOfPlayer(s, target.userId) : null
  )
  const { mutual, profileSettled, mutualSettled } = useProfileCardData(target, relationship)
  const pathname = router.state.location.pathname
  const memberProfile = useCardMemberProfile(target.userId, server?.id, pathname)

  const live = isUserLive(target.userId, myCall, serverCalls)
  const stream = liveTarget({
    userId: target.userId,
    meId: me?.id,
    call: myCall,
    serverCalls,
    canConnect: (channelId) => access.canInChannel(channelId, combine(Perm.VIEW_CHANNEL, Perm.CONNECT))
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
    pendingUsername,
    level,
    online,
    knownStatus,
    mutual,
    profileSettled,
    mutualSettled
  })
  const theme = resolveProfileTheme(view.card.profile_theme)
  const look = profileThemeLook(theme)
  const noteScope = noteScopeFromCard(memberProfile)
  const quickNote = view.isMe
    ? {
        scope: noteScope,
        onSave: (text: string) => saveMyNote(text, noteScope),
        onResetToGlobal:
          noteScope.kind === 'server'
            ? () => resetMyServerNote(noteScope.serverId)
            : undefined
      }
    : undefined

  const editProfile = (): void => {
    close()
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

  return {
    me,
    profile,
    mutual,
    channels,
    relationship,
    badgesLoaded,
    joinableActivity,
    profileSettled,
    mutualSettled,
    memberProfile,
    live,
    stream,
    view,
    theme,
    look,
    quickNote,
    replayLevelUp,
    editProfile,
    editNickname
  }
}
