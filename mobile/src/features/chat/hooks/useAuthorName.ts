import { friendName, type Nicknames } from '../../personalNotes/lib/friendNames'
import { useFriendNickname } from '../../personalNotes/store/friendNicknameStore'
import { useMessageTextInfo } from '../components/markdown/messageTextContext'

interface Authored {
  author_id?: string
  author?: { display_name?: string; username?: string } | null
  conversation_id?: string | null
  webhook_id?: string | null
}

/** Quem escreveu, com os apelidos da sala: em DM e grupo, os que dei a amigos; em canal, os do servidor. O webhook usa o nome da mensagem. */
export function authorNameOf(message: Authored, nicknames: Nicknames | undefined): string {
  return friendName({ id: message.author_id ?? '', ...message.author }, message.webhook_id ? undefined : nicknames)
}

/** O nome de quem escreveu. Fora do chat aberto (sem o contexto dele), quem chama passa os apelidos do servidor. */
export function useAuthorName(message: Authored | undefined, nicknames?: Nicknames): string {
  const friendNickname = useFriendNickname(message?.conversation_id ? message.author_id : undefined)
  const chatNicknames = useMessageTextInfo()?.nicknames
  return friendNickname || authorNameOf(message ?? {}, message?.conversation_id ? undefined : (nicknames ?? chatNicknames))
}
