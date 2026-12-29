// Cópia do desktop (frontend/src/renderer/src/features/conduta/lib/unban.ts): mantenha os dois iguais.
export interface UnbanDeps {
  unban: (serverId: string, userId: string) => Promise<void>
  withdraw: (serverId: string, recordId: string) => Promise<void>
}

/** none: só desbaniu; withdrawn: retirou os registros; withdraw_failed: desbaniu, mas algum registro ficou. */
export type UnbanResult = 'none' | 'withdrawn' | 'withdraw_failed'

/**
 * Desbane e, se pediu, retira os registros de banimento da pessoa. Os registros
 * só saem depois do desbanimento dar certo; falha ao retirar não desfaz o desbanimento.
 */
export async function unbanAndWithdraw(
  serverId: string,
  userId: string,
  recordIds: string[],
  deps: UnbanDeps
): Promise<UnbanResult> {
  await deps.unban(serverId, userId)
  if (recordIds.length === 0) return 'none'
  const results = await Promise.allSettled(recordIds.map((id) => deps.withdraw(serverId, id)))
  return results.every((r) => r.status === 'fulfilled') ? 'withdrawn' : 'withdraw_failed'
}
