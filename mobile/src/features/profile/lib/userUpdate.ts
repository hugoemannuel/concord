import { useAuthStore } from '../../auth/store/authStore'
import type { ConversationPerson, ConversationSummary } from '../../chat/api/conversations'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { withMemberProfile } from '../../memberProfiles/lib/memberProfile'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useNameStyleStore } from '../store/nameStyleStore'
import { useProfileCardStore } from '../store/profileCardStore'
import type { NameStyle } from './nameStyle'
import type { ProfileData } from './profileTypes'

// Perfil novo de alguém (evento user:update): nome, foto, moldura e faixa em todo lugar que mostra a pessoa.

/** O que muda da pessoa nas listas. Ausente no evento = tirou (o JSON omite): não fica a imagem velha. */
const lookOf = (p: ProfileData) => ({
  display_name: p.display_name,
  avatar_url: p.avatar_url ?? null,
  nameplate_url: p.nameplate_url ?? null,
  avatar_decoration_url: p.avatar_decoration_url ?? null
})

type Look = ReturnType<typeof lookOf>

function applyToSession(profile: ProfileData, look: Look): void {
  const { user, setUser } = useAuthStore.getState()
  // O status da sessão é o escolhido (ex.: invisível), não o efetivo que vem no evento.
  if (user?.id === profile.id) setUser({ ...user, ...profile, ...look, status: user.status })
}

function applyToFriends(id: string, look: Look): void {
  const { friends } = useFriendsStore.getState()
  if (friends.some((f) => f.id === id)) useFriendsStore.setState({ friends: friends.map((f) => (f.id === id ? { ...f, ...look } : f)) })
}

function withPerson(conversation: ConversationSummary, id: string, look: Look): ConversationSummary {
  const patch = <T extends ConversationPerson | undefined>(p: T): T => (p?.id === id ? { ...p, ...look } : p)
  return { ...conversation, other_user: patch(conversation.other_user), members: conversation.members.map(patch) }
}

function applyToConversations(id: string, look: Look): void {
  const { conversations, friends } = useConversationsStore.getState()
  const has = (c: ConversationSummary): boolean => c.other_user?.id === id || c.members.some((m) => m.id === id)
  if (conversations.some(has)) useConversationsStore.setState({ conversations: conversations.map((c) => (has(c) ? withPerson(c, id, look) : c)) })
  if (friends.some((f) => f.id === id)) useConversationsStore.setState({ friends: friends.map((f) => (f.id === id ? { ...f, ...look } : f)) })
}

function applyToMembers(profile: ProfileData, look: Look): void {
  const { byServer, patchMember } = useServerMembersStore.getState()
  const style = profile.name_style ? { name_style: profile.name_style as NameStyle } : {}
  for (const [serverId, members] of Object.entries(byServer)) {
    const member = members.find((m) => m.user_id === profile.id)
    // O perfil deste servidor, se há um, continua por cima do global que chegou.
    if (member) patchMember(serverId, profile.id, withMemberProfile({ ...look, ...style, member_profile: member.member_profile }))
  }
}

function applyToCard(profile: ProfileData, look: Look): void {
  const { cards, put } = useProfileCardStore.getState()
  // Só o cartão já visto: o vínculo (relationship) não vem no evento e fica como estava.
  if (cards[profile.id]) put({ ...cards[profile.id], ...profile, ...look })
}

export function applyUserUpdate(update: ProfileData): void {
  // Ausente no evento = tirou a música da nota: não fica a velha.
  const profile = { ...update, note_music: update.note_music ?? null }
  const look = lookOf(profile)
  if (profile.name_style) useNameStyleStore.getState().put(profile.id, profile.name_style)
  applyToSession(profile, look)
  applyToFriends(profile.id, look)
  applyToConversations(profile.id, look)
  applyToMembers(profile, look)
  applyToCard(profile, look)
}
