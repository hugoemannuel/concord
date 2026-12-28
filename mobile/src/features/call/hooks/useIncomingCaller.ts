import { useFriendNickname } from '../../personalNotes/store/friendNicknameStore'
import type { CallUser } from '../lib/callTypes'
import { useIncomingCallStore } from '../store/incomingCallStore'

export interface IncomingCaller {
  name: string
  /** Fonte e efeito do nome de quem liga; o grupo e quem tem apelido ficam sem. */
  nameLook: { userId?: string; nameStyle?: CallUser['name_style'] }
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
  if (group) return { name: group.name, nameLook: { nameStyle: null }, picture: group.iconUrl, decorationUrl: undefined, hint: `${caller} está ligando para o grupo` }
  return { name: caller, nameLook: { userId: initiator.id, nameStyle: nickname ? null : initiator.name_style }, picture: initiator.avatar_url, decorationUrl: initiator.avatar_decoration_url, hint: 'Está te ligando' }
}
