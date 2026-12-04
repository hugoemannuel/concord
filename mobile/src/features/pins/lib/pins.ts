import type { PinnedMessage } from '../api/pins'

/** "+N fixada(s)" ao lado da mais recente; null quando ela é a única (igual ao desktop). */
export function morePinsLabel(count: number): string | null {
  const others = count - 1
  if (others < 1) return null
  return `+${others} fixada${others > 1 ? 's' : ''}`
}

interface PinEventPayload {
  channel_id?: string
  message?: PinnedMessage
  message_id?: string
}

/**
 * Aplica channel:pin:add/remove na lista do canal (a mais recente primeiro). Evento de outro canal, sem dados
 * ou de outro tipo devolve null (nada muda).
 */
export function applyPinEvent(list: PinnedMessage[], channelId: string, type: string, payload: PinEventPayload | null): PinnedMessage[] | null {
  if (!payload || payload.channel_id !== channelId) return null
  if (type === 'channel:pin:add' && payload.message?.id) {
    const pin = payload.message
    return [pin, ...list.filter((p) => p.id !== pin.id)]
  }
  if (type === 'channel:pin:remove' && payload.message_id) return list.filter((p) => p.id !== payload.message_id)
  return null
}
