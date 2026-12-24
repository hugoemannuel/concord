import { request } from '../../../shared/api/client'
import { keepWithId } from '../../../shared/lib/listGuards'

export interface CardCommand {
  name: string
  description: string
}

/** Os comandos de um bot no canal aberto: os mesmos que o "/" mostra ali. */
export async function listBotCommands(channelId: string, botId: string): Promise<CardCommand[]> {
  const body = await request<{ bots?: unknown }>(`/channels/${encodeURIComponent(channelId)}/commands`)
  const bot = keepWithId<{ id: string; commands?: unknown }>(body?.bots ?? [], 'id', 'bot-commands').find((b) => b.id === botId)
  return keepWithId<CardCommand>(bot?.commands ?? [], 'name', 'bot-commands')
}
