// Cópia do desktop (frontend/src/renderer/src/features/servers/lib/channelDeletion.ts): mantenha os dois iguais.
// Quais canais se apagam e o que o servidor perde com #avisos e #musica (ADR 0141).
import type { Channel, SystemChannelKind } from '../api/channels'

// O que muda no servidor sem o canal, dito na confirmação.
const LOSS: Partial<Record<SystemChannelKind, string>> = {
  notices:
    'Sem ele, o servidor para de dar boas-vindas a quem entra. Criar outro canal com o mesmo nome não traz as boas-vindas de volta.',
  maestro: 'Sem ele, o Maestro passa a responder no canal em que pedirem a música.'
}

/** O que se perde além das mensagens (null nos canais comuns). */
export function deletionLoss(channel: Pick<Channel, 'system_kind'>): string | null {
  return (channel.system_kind && LOSS[channel.system_kind]) || null
}

/**
 * Canal comum, #avisos ou #musica. O da sala de evento só o evento apaga, e os
 * de alerta o servidor recriaria sozinho.
 */
export function isDeletableChannel(
  channel: Pick<Channel, 'is_system' | 'system_kind' | 'managed'>
): boolean {
  if (channel.managed) return false
  return !channel.is_system || deletionLoss(channel) !== null
}
