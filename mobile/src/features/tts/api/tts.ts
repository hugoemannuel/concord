import { request } from '../../../shared/api/client'
import type { ExtraMessageData, Message } from '../../chat/api/messages'
import { parseTTSCommand } from '../lib/ttsCommand'

/** O texto a mandar como TTS, ou null se a mensagem não é um /tts (com anexo, GIF ou figurinha, não é). */
export function ttsTextOf(content: string, extra: ExtraMessageData | undefined): string | null {
  if (extra?.attachmentIds?.length || extra?.stickerId || extra?.gifUrl) return null
  return parseTTSCommand(content)
}

/** Manda a mensagem TTS pela rota da sala (`/channels/:id` ou `/conversations/:id`). */
export function sendTTSMessage(roomBase: string, text: string): Promise<Message> {
  return request<Message>(`${roomBase}/tts`, { method: 'POST', body: JSON.stringify({ content: text }) })
}
