import { friendName, type Nicknames } from '../../personalNotes/lib/friendNames'
import { useFriendNickname } from '../../personalNotes/store/friendNicknameStore'

interface Authored {
  author_id?: string
  author?: { display_name?: string; username?: string } | null
  conversation_id?: string | null
}

/** Quem escreveu: em DM e grupo, o apelido que dei (se for amigo); em canal, o nome de sempre. */
export function authorNameOf(message: Authored, nicknames: Nicknames | undefined): string {
  return friendName({ id: message.author_id ?? '', ...message.author }, message.conversation_id ? nicknames : undefined)
}

export function useAuthorName(message: Authored | undefined): string {
  const nickname = useFriendNickname(message?.conversation_id ? message.author_id : undefined)
  return nickname || authorNameOf(message ?? {}, undefined)
}
