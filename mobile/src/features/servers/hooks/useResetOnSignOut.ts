import { useEffect } from 'react'
import { useAgeGateStore } from '../../agegate/store/ageGateStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import { useVoiceChannelsStore } from '../../call/store/voiceChannelsStore'
import { resetCreditos } from '../../creditos/store/creditosLive'
import { useConductRecordsStore } from '../../conduta/store/conductRecordsStore'
import { useActiveRoomStore } from '../../chat/store/activeRoomStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useSeenUntilStore } from '../../chat/store/seenUntilStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { resetEventAccessStore } from '../../events/store/eventAccessStore'
import { usePostDraftStore } from '../../forum/store/postDraftStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { usePresenceStore } from '../../friends/store/presenceStore'
import { usePalpitesStore } from '../../palpites/store/palpitesStore'
import { resetGameAccounts } from '../../jogos/store/contasDeJogo'
import { useJoinRequestsStore } from '../../joinrequests/store/joinRequestsStore'
import { usePendingCountsStore } from '../../joinrequests/store/pendingCountsStore'
import { useBadgeStore } from '../../levels/store/badgeStore'
import { useLevelStore } from '../../levels/store/levelStore'
import { useLinkPreviewStore } from '../../linkpreview/store/linkPreviewStore'
import { useMessageFavoritesStore } from '../../messageFavorites/store/messageFavoritesStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { useInvitePreviewCache } from '../store/invitePreviewCacheStore'
import { useOfficialServerStore } from '../../oficial/store/officialServerStore'
import { resetPlugins } from '../../plugins/store/resetPlugins'
import { useProfileCardStore } from '../../profile/store/profileCardStore'
import { useNameStyleStore } from '../../profile/store/nameStyleStore'
import { resetProposals } from '../../proposals/store/resetProposals'
import { useSalinhasStore } from '../../salinhasEmJogo/store/salinhasStore'
import { useCustomThemesStore } from '../../appearance/store/customThemesStore'
import { useSavedProfilesStore } from '../../savedProfiles/store/savedProfilesStore'
import { useSearchStore } from '../../search/store/searchStore'
import { useServerLevelStore } from '../../serverlevel/store/serverLevelStore'
import { resetServerProfileRequests } from '../../serverprofile/store/serverProfileStore'
import { useServerTagStore } from '../../serverprofile/store/serverTagStore'
import { useTopicsStore } from '../../topics/store/topicsStore'
import { useSelectedServerStore } from '../store/selectedServerStore'
import { useServerLayoutStore } from '../store/serverLayoutStore'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServerRolesStore } from '../store/serverRolesStore'
import { useServersStore } from '../store/serversStore'

/** Ao sair da conta, apaga servidores, canais, conversas, amigos, presença, não lidas, cartões de perfil, a busca e a seleção: nada vaza para a próxima conta. */
export function useResetOnSignOut(): void {
  const signedOut = useAuthStore((s) => s.status === 'signedOut')
  useEffect(() => {
    if (!signedOut) return
    useServersStore.getState().reset()
    useSalinhasStore.getState().reset()
    resetProposals()
    resetCreditos()
    resetGameAccounts()
    usePalpitesStore.getState().reset()
    usePendingCountsStore.getState().reset()
    useJoinRequestsStore.getState().reset()
    useServerLevelStore.getState().reset()
    useSavedProfilesStore.getState().reset()
    useCustomThemesStore.getState().reset()
    useServerTagStore.getState().reset()
    resetServerProfileRequests()
    useServerLayoutStore.getState().reset()
    resetEventAccessStore()
    useServerRolesStore.getState().reset()
    useServerMembersStore.getState().reset()
    useConductRecordsStore.getState().reset()
    useBoasVindasStore.getState().reset()
    useOfficialServerStore.getState().reset()
    useMessageFavoritesStore.getState().reset()
    useLinkPreviewStore.getState().reset()
    useConversationsStore.getState().reset()
    usePresenceStore.getState().reset()
    useFriendsStore.getState().reset()
    useUnreadStore.getState().reset()
    resetPlugins()
    useVoiceChannelsStore.getState().reset()
    useSeenUntilStore.getState().reset()
    useProfileCardStore.getState().reset()
    useNameStyleStore.getState().reset()
    useLevelStore.getState().reset()
    useBadgeStore.getState().reset()
    useSearchStore.getState().close()
    useAgeGateStore.getState().reset()
    useNotifySettingsStore.getState().reset()
    // A prévia diz se já sou membro: é da conta.
    useInvitePreviewCache.getState().reset()
    useSearchStore.getState().clearJump()
    useActiveRoomStore.getState().reset()
    useTopicsStore.getState().reset()
    usePostDraftStore.getState().reset()
    useSelectedServerStore.getState().reset()
  }, [signedOut])
}
