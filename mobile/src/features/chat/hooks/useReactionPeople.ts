import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { useMessageTextInfo } from '../components/markdown/messageTextContext'
import type { ReactionPerson } from '../lib/reactionPeople'
import { usePeople } from './usePeople'

/** Quem reagiu, com os nomes da sala: em canal, os apelidos do servidor; em DM e grupo, os que dei a amigos. */
export function useReactionPeople(userIds: string[]): ReactionPerson[] {
  const info = useMessageTextInfo()
  const friendNicknames = useFriendNicknameStore((s) => s.nicknames)
  return usePeople(userIds, info?.serverId, info?.serverId ? info.nicknames : friendNicknames)
}
