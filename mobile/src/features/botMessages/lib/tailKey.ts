// Cópia adaptada do desktop (frontend/src/renderer/src/features/botMessages/lib/tailKey.ts): só a sala pedida.
import type { EphemeralReply, PendingInteraction } from '../store/interactionStore'

/**
 * Número que sobe quando chega algo dos bots no fim da conversa. Não é a soma: a resposta que entra no lugar de uma
 * espera daria o mesmo total.
 */
export function tailKey(s: { pending: PendingInteraction[]; replies: EphemeralReply[] }, room: string): number {
  const commands = s.pending.filter((p) => p.room === room && p.kind === 'command')
  const failed = commands.filter((p) => p.status === 'failed')
  const replies = s.replies.filter((r) => r.room === room)
  return replies.length * 10_000 + failed.length * 100 + commands.length
}
