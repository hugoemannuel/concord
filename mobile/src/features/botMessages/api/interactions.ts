// Cópia do desktop (frontend/src/renderer/src/features/botMessages/api/interactions.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'
import { keepWithId } from '../../../shared/lib/listGuards'
import { roomPath } from '../../chat/api/messages'
import type { CommandBot, OptionValue } from '../lib/types'

export type InteractionBody =
  | { type: 'command'; bot_id: string; command: string; options: Record<string, OptionValue> }
  /** `interaction_id`: só no componente de uma resposta efêmera (ela não está no banco). */
  | { type: 'component'; message_id: string; custom_id: string; values?: string[]; interaction_id?: string }
  | { type: 'modal'; interaction_id: string; custom_id: string; values: Record<string, string> }

/** Comandos dos bots que enxergam a sala. */
export async function listRoomCommands(room: string): Promise<CommandBot[]> {
  const body = await request<{ bots?: unknown }>(`${roomPath(room)}/commands`)
  return keepWithId<CommandBot>(body?.bots, 'id', 'bot-commands').map((bot) => ({
    ...bot,
    commands: keepWithId(bot.commands, 'name', 'bot-commands')
  }))
}

/** Usa um comando, um componente ou manda um modal; a resposta do bot vem pelo WebSocket. */
export function sendInteraction(room: string, body: InteractionBody): Promise<{ interaction_id: string }> {
  return request<{ interaction_id: string }>(`${roomPath(room)}/interactions`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
}
