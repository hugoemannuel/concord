import { useCallStore } from '../../call/store/callStore'
import { useServerStore } from '../store/serverStore'
import { isFullForMe } from '../lib/voiceChannelRow'
import { useServerAccess } from './useServerAccess'

/** O canal de voz do servidor aberto está cheio para mim (ver isFullForMe)? */
export function useChannelFull(channelId: string): boolean {
  const access = useServerAccess()
  const limit = useServerStore((s) => s.channels.find((c) => c.id === channelId)?.user_limit)
  return useCallStore((s) => isFullForMe({ id: channelId, user_limit: limit }, s, access))
}
