import type { CallStateResponse } from '../../call/api/calls'
import type { VoiceChannels } from '../../call/lib/voiceChannels'
import type { Friend } from '../api/friends'

// Porte do desktop (frontend/src/renderer/src/features/friends/lib/onlineFriends.ts).

export interface VoicePerson {
  id: string
  name: string
  avatarUrl: string | null
}

export interface FriendInVoice {
  friend: Friend
  serverId: string
  channelId: string
  /** Todo mundo na call (não só amigos), para a pilha de fotos. */
  people: VoicePerson[]
}

/** Canal de cada pessoa em call de servidor (o primeiro, se aparecer em dois). */
function callByUser(channels: VoiceChannels): Map<string, CallStateResponse> {
  const byUser = new Map<string, CallStateResponse>()
  for (const entry of Object.values(channels)) {
    for (const p of entry.participants) if (!byUser.has(p.user_id)) byUser.set(p.user_id, entry)
  }
  return byUser
}

const peopleOf = (entry: CallStateResponse): VoicePerson[] =>
  entry.participants.map((p) => ({ id: p.user_id, name: p.display_name || p.username || 'Usuário', avatarUrl: p.avatar_url ?? null }))

/** Amigos em canais de voz de servidor, com onde estão e quem está com eles. */
export function friendsInVoice(friends: Friend[], channels: VoiceChannels): FriendInVoice[] {
  const byUser = callByUser(channels)
  return friends.flatMap((friend) => {
    const entry = byUser.get(friend.id)
    if (!entry?.call?.server_id || !entry.call.channel_id) return []
    return [{ friend, serverId: entry.call.server_id, channelId: entry.call.channel_id, people: peopleOf(entry) }]
  })
}
