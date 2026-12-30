import { useAuthStore } from '../../auth/store/authStore'
import { isBotUser } from '../../music/lib/bots'
import { useModerationAccessStore } from '../store/moderationAccessStore'

/** Mostrar "Moderar conta" nesta pessoa: tenho o papel, e não sou eu nem um bot. */
export function useCanModerate(userId: string, isBot = false): boolean {
  const canPunish = useModerationAccessStore((s) => s.canPunish)
  const meId = useAuthStore((s) => s.user?.id)
  return canPunish && Boolean(userId) && userId !== meId && !isBot && !isBotUser(userId)
}
