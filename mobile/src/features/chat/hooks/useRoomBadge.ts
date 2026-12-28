import { roomBadge, type RoomBadge } from '../lib/roomBadge'
import { useUnreadStore } from '../store/unreadStore'

/** O selo de um canal: só a linha dele redesenha quando chega mensagem. */
export function useRoomBadge(channelId: string, muted: boolean): RoomBadge | null {
  const mentions = useUnreadStore((s) => s.mentionsByChannel[channelId] ?? 0)
  const unread = useUnreadStore((s) => s.byChannel[channelId] ?? 0)
  return roomBadge(mentions, unread, muted)
}
