import { listChannels } from '../../servers/api/channels'
import { getServer } from '../../servers/api/servers'
import { promptServer } from '../lib/ai/promptServer'
import type { PromptServer } from '../lib/ai/botPrompt'
import { useLoad } from './useLoad'

/** Canais e cargos do servidor escolhido, para o texto da IA já ir com os ids certos. */
export function usePromptServer(serverId: string | null): PromptServer | null {
  const { data } = useLoad(serverId, async () => {
    const id = serverId ?? ''
    const [server, channels] = await Promise.all([getServer(id), listChannels(id)])
    return promptServer(server.server, channels, server.roles ?? [])
  })
  return data
}
