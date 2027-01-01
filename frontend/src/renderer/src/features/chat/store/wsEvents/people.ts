// Pessoas: presença, perfil atualizado e amizades.
import type { PublicProfile } from '../../../profile/api/users'
import type { ChatWsContext, WsHandler } from './context'
import { ping } from './alerts'
import { memberLookWith } from '../../../memberProfiles/lib/memberProfile'
import { useProfileStore } from '../../../profile/store/profileStore'
import { sessionGuard } from '../../../auth/lib/sessionGuard'
import { useAuthStore } from '../../../auth/store/authStore'
import { useServerStore } from '../../../servers/store/serverStore'
import { useFriendStore } from '../../../friends/store/friendStore'
import { presenceStatusOf, type PresenceStatus } from '../../../friends/lib/presenceStatus'
import { createBurst } from '../../lib/burst'
import { withPresence } from '../../lib/presenceMaps'
import { friendRequestNotification } from '../../../notifications/lib/notifications'
import { showToast } from '../../../../shared/store/toastStore'

interface FriendUser {
  id: string
  username: string
  display_name: string
}

type Look = Pick<PublicProfile, 'display_name' | 'avatar_url' | 'name_style'>

/** O que muda na aparência da pessoa em listas (nome, foto, estilo do nome). */
export const lookOf = (profile: PublicProfile): Look => ({
  display_name: profile.display_name,
  avatar_url: profile.avatar_url ?? null,
  ...(profile.name_style ? { name_style: profile.name_style } : {})
})

function applyToSession(profile: PublicProfile): void {
  const auth = useAuthStore.getState()
  // O status da sessão é o escolhido (ex.: invisível), não o efetivo.
  if (auth.user?.id === profile.id)
    auth.setUser({
      ...auth.user,
      ...profile,
      // Ausente no evento = tirou (o JSON omite): não fica a música nem a faixa velha.
      note_music: profile.note_music ?? null,
      nameplate_url: profile.nameplate_url ?? null,
      avatar_decoration_url: profile.avatar_decoration_url ?? null,
      status: auth.user.status
    })
}

function applyToMembers(userId: string, look: Look): void {
  const servers = useServerStore.getState()
  const serverId = servers.currentServer?.id
  const member = servers.currentMembers.find((m) => m.user_id === userId)
  if (serverId && member) {
    // O user:update é o perfil global: o que é do servidor continua.
    servers.updateMember(serverId, { ...member, ...memberLookWith(look, member.member_profile) })
  }
}

function applyToFriends(profile: PublicProfile, look: Look): void {
  useFriendStore.getState().updatePerson(profile.id, {
    ...look,
    username: profile.username,
    status_text: profile.status_text ?? '',
    avatar_decoration_url: profile.avatar_decoration_url ?? null
  })
}

/**
 * Perfil novo de alguém (evento user:update): o cache de perfis (que avatar e
 * nome leem em todo lugar), a própria sessão, a lista de membros e de amigos.
 */
export function applyUserUpdate(profile: PublicProfile): void {
  useProfileStore.getState().apply(profile)
  const look = lookOf(profile)
  applyToSession(profile)
  applyToMembers(profile.id, look)
  applyToFriends(profile, look)
}

const PRESENCE_BURST_MS = 250
/** O contexto do último aviso (é sempre o mesmo store) e se a sessão dele ainda vale. */
let presenceTo: { ctx: ChatWsContext; sameSession: () => boolean } | null = null
const pushPresence = createBurst<PresenceStatus>((news) => {
  if (presenceTo?.sameSession()) presenceTo.ctx.set((state) => withPresence(state, news))
}, PRESENCE_BURST_MS)

const handlePresence: WsHandler = (payload, ctx) => {
  presenceTo = { ctx, sameSession: sessionGuard() }
  pushPresence(payload.user_id as string, presenceStatusOf(payload.status, Boolean(payload.online)))
}

// Alguém mudou nome/foto/banner/bio: atualiza onde a pessoa aparece.
const handleUserUpdate: WsHandler = (payload) => {
  const profile = payload.user as PublicProfile | undefined
  if (profile?.id) applyUserUpdate(profile)
}

const reloadFriends = (): void => {
  useFriendStore.getState().loadAll()
}

// Pedido de amizade: som + notificação (Não perturbe silencia).
const handleFriendRequest: WsHandler = (payload) => {
  reloadFriends()
  const user = payload.user as FriendUser | undefined
  if (!user) return
  ping(friendRequestNotification(user))
  showToast.info(`${user.display_name} (@${user.username}) te enviou um pedido de amizade`)
}

const handleFriendAccepted: WsHandler = (payload) => {
  reloadFriends()
  const user = payload.user as FriendUser | undefined
  if (user) showToast.success(`${user.display_name} aceitou seu pedido de amizade`)
}

export const PEOPLE_HANDLERS: Record<string, WsHandler> = {
  'presence:update': handlePresence,
  'user:update': handleUserUpdate,
  'friend:request': handleFriendRequest,
  'friend:request:accepted': handleFriendAccepted,
  // Recusa, cancelamento, remoção e bloqueio só atualizam as listas (o
  // Discord também não avisa).
  'friend:request:declined': reloadFriends,
  'friend:request:cancelled': reloadFriends,
  'friend:removed': reloadFriends,
  // Agi em outro aparelho meu (pedi, aceitei, recusei ou cancelei).
  'friend:sync': reloadFriends,
  'relationship:blocked': reloadFriends,
  'relationship:unblocked': reloadFriends
}
