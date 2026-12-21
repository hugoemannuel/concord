import { useEffect } from 'react'
import { useAgeGateStore } from '../../agegate/store/ageGateStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import { useActiveRoomStore } from '../../chat/store/activeRoomStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { usePresenceStore } from '../../friends/store/presenceStore'
import { useBadgeStore } from '../../levels/store/badgeStore'
import { useLevelStore } from '../../levels/store/levelStore'
import { useLinkPreviewStore } from '../../linkpreview/store/linkPreviewStore'
import { useMessageFavoritesStore } from '../../messageFavorites/store/messageFavoritesStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { useInvitePreviewCache } from '../store/invitePreviewCacheStore'
import { useProfileCardStore } from '../../profile/store/profileCardStore'
import { useSearchStore } from '../../search/store/searchStore'
import { useTopicsStore } from '../../topics/store/topicsStore'
import { useSelectedServerStore } from '../store/selectedServerStore'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServerRolesStore } from '../store/serverRolesStore'
import { useServersStore } from '../store/serversStore'

/** Ao sair da conta, apaga servidores, canais, conversas, amigos, presença, não lidas, cartões de perfil, a busca e a seleção: nada vaza para a próxima conta. */
export function useResetOnSignOut(): void {
  const signedOut = useAuthStore((s) => s.status === 'signedOut')
  useEffect(() => {
    if (!signedOut) return
    useServersStore.getState().reset()
    useServerRolesStore.getState().reset()
    useServerMembersStore.getState().reset()
    useBoasVindasStore.getState().reset()
    useMessageFavoritesStore.getState().reset()
    useLinkPreviewStore.getState().reset()
    useConversationsStore.getState().reset()
    usePresenceStore.getState().reset()
    useFriendsStore.getState().reset()
    useUnreadStore.getState().reset()
    useProfileCardStore.getState().reset()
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
    useSelectedServerStore.getState().select(null)
  }, [signedOut])
}
