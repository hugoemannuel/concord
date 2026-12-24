import type { EphemeralReply, PendingInteraction } from '../store/interactionStore'

/**
 * Número que muda sempre que muda o que os bots mostram no fim da conversa. Não é
 * a soma: a resposta que entra no lugar de uma espera daria o mesmo total.
 */
export function tailKey(s: { pending: PendingInteraction[]; replies: EphemeralReply[] }): number {
  const commands = s.pending.filter((p) => p.kind === 'command')
  const failed = commands.filter((p) => p.status === 'failed')
  return s.replies.length * 10_000 + failed.length * 100 + commands.length
}
