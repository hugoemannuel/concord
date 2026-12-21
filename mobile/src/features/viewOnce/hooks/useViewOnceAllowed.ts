import { useRoomChannel } from '../../topics/hooks/useRoomAccess'
import { viewOnceAllowedIn } from '../lib/viewOnce'

/** A sala aceita visualização única? DM e grupo sempre; canal só com ela liberada e fora dos canais de sistema (tópico, pelo canal pai). */
export function useViewOnceAllowed(room: string, serverId?: string): boolean {
  const { channel } = useRoomChannel(serverId, room.startsWith('channel:') ? room.slice('channel:'.length) : undefined)
  return viewOnceAllowedIn(room, channel)
}
