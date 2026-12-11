import { useAuthStore } from '../../auth/store/authStore'
import { usePresenceStore } from '../../friends/store/presenceStore'
import { presenceOfMe, type PresenceStatus } from '../../friends/lib/presenceStatus'

/**
 * Status para a bolinha do cartão. A minha segue o status que escolhi (sem escolha conhecida, online:
 * o app está aberto); de outra pessoa sem status conhecido não mostramos bolinha.
 */
export function useCardPresence(userId: string): PresenceStatus | undefined {
  const known = usePresenceStore((s) => s.statuses[userId])
  const isMe = useAuthStore((s) => s.user?.id === userId)
  const myStatus = useAuthStore((s) => s.user?.status)
  return isMe ? presenceOfMe(myStatus) : known
}
