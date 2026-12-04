import { useServersStore } from '../../servers/store/serversStore'
import { viewOnceAllowedIn } from '../lib/viewOnce'

/** A sala aceita visualização única? DM e grupo sempre; canal só com ela liberada e fora dos canais de sistema. */
export function useViewOnceAllowed(room: string, serverId?: string): boolean {
  const channelId = room.startsWith('channel:') ? room.slice('channel:'.length) : null
  const channel = useServersStore((s) => (channelId && serverId ? s.channelsByServer[serverId]?.find((c) => c.id === channelId) : undefined))
  return viewOnceAllowedIn(room, channel)
}
