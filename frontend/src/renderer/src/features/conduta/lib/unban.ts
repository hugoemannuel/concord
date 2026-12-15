export interface UnbanDeps {
  unban: (serverId: string, userId: string) => Promise<void>
  withdraw: (serverId: string, recordId: string) => Promise<void>
}

/**
 * Desbane e, se pediu, retira o registro de má conduta. O registro só sai
 * depois do desbanimento dar certo; devolve se retirou.
 */
export async function unbanAndWithdraw(
  serverId: string,
  userId: string,
  recordId: string | null,
  deps: UnbanDeps
): Promise<boolean> {
  await deps.unban(serverId, userId)
  if (!recordId) return false
  await deps.withdraw(serverId, recordId)
  return true
}
