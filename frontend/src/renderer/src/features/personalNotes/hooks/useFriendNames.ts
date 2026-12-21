import { useProfileScope } from '../../memberProfiles/hooks/useProfileScope'
import { useUserLook, type LookFallback, type UserLook } from '../../profile/store/profileStore'
import type { Nicknames } from '../lib/friendNames'
import { useFriendNicknameStore } from '../store/friendNicknameStore'

// Quem mostra o nome de uma pessoa não consulta o store direto: passa por
// aqui (listas, DMs) ou por servers/hooks/useServerNames (salas e calls, com o
// mapa de apelidos), que junta os dois tipos de apelido.

/**
 * Os apelidos que dei a amigos (userId -> apelido). Dentro de um servidor
 * (ProfileScope, ADR 0051) eles não valem: undefined.
 */
export function useFriendNicknames(): Nicknames | undefined {
  const scope = useProfileScope()
  return useFriendNicknameStore((s) => (scope ? undefined : s.nicknames))
}

/** O apelido que dei a esta pessoa (não redesenha quando muda o de outra). */
export function useFriendNickname(userId: string | null | undefined): string | undefined {
  const scope = useProfileScope()
  return useFriendNicknameStore((s) => (scope || !userId ? undefined : s.nicknames[userId]))
}

export interface FriendLook extends UserLook {
  /** O nome é um apelido: aparece sem o estilo da pessoa, como o de servidor. */
  nicknamed: boolean
}

/** useUserLook para amigos, DMs e grupos: o nome é o apelido que dei, se houver. */
export function useFriendLook(userId: string | undefined, fallback: LookFallback): FriendLook {
  const look = useUserLook(userId, fallback)
  const nickname = useFriendNickname(userId)
  return { ...look, name: nickname || look.name, nicknamed: Boolean(nickname) }
}
