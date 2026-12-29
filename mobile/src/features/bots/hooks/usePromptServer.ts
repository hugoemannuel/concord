// Cópia adaptada do desktop (frontend/src/renderer/src/features/bots/hooks/usePromptServer.ts): mantenha os dois iguais.
import { listChannels } from '../../servers/api/channels'
import { getServerDetail } from '../../servers/api/members'
import type { Role } from '../../servers/lib/permissions'
import type { PromptServer } from '../lib/ai/botPrompt'
import { promptServer } from '../lib/ai/promptServer'
import { useLoad } from './useLoad'

/** Canais e cargos do servidor escolhido, para o texto da IA já ir com os ids certos. */
export function usePromptServer(serverId: string | null): PromptServer | null {
  const { data } = useLoad(serverId, async () => {
    const id = serverId ?? ''
    const [detail, channels] = await Promise.all([getServerDetail(id), listChannels(id)])
    return promptServer(detail.server, channels, (detail.roles ?? []) as Role[])
  })
  return data
}
