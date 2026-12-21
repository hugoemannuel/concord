import type { ConversationPerson } from '../../chat/api/conversations'
import type { Nicknames } from '../../personalNotes/lib/friendNames'
import type { Channel } from '../../servers/api/channels'
import type { ServerMember } from '../../servers/api/members'
import type { SearchChannel, SearchUser } from './searchSuggestions'

/** Membros do servidor como opções de from:/mentions: (sem username não dá para filtrar). */
export function usersFromMembers(members: readonly ServerMember[]): SearchUser[] {
  return members
    .filter((m) => m.username)
    .map((m) => ({ id: m.user_id, username: m.username as string, displayName: m.display_name || (m.username as string), nickname: m.nickname, avatarUrl: m.avatar_url }))
}

/** Participantes da DM ou do grupo como opções de from:/mentions:, com o apelido que dei a amigos. */
export function usersFromPeople(people: readonly ConversationPerson[], nicknames?: Nicknames): SearchUser[] {
  return people.map((p) => ({ id: p.id, username: p.username, displayName: p.display_name || p.username, nickname: nicknames?.[p.id], avatarUrl: p.avatar_url }))
}

/** Canais de texto e fóruns do servidor como opções de in: (o do canal pega os tópicos dele). */
export function textChannels(channels: readonly Channel[]): SearchChannel[] {
  return channels.filter((c) => c.type !== 'voice').map((c) => ({ id: c.id, name: c.name }))
}
