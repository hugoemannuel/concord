import { useFriendNickname } from '../../personalNotes/store/friendNicknameStore'
import { useIncomingCallStore } from '../store/incomingCallStore'

export interface IncomingCaller {
  name: string
  picture: string | null | undefined
  decorationUrl: string | null | undefined
  /** "Está te ligando", ou quem ligou para o grupo. */
  hint: string
}

/** Quem está ligando, como a pessoa conhece: o apelido que ela deu, ou o grupo com quem ligou. */
export function useIncomingCaller(): IncomingCaller | null {
  const call = useIncomingCallStore((s) => s.call)
  const nickname = useFriendNickname(call?.initiator.id)
  if (!call) return null
  const { initiator, group } = call
  const caller = nickname || initiator.display_name
  if (group) return { name: group.name, picture: group.iconUrl, decorationUrl: undefined, hint: `${caller} está ligando para o grupo` }
  return { name: caller, picture: initiator.avatar_url, decorationUrl: initiator.avatar_decoration_url, hint: 'Está te ligando' }
}
