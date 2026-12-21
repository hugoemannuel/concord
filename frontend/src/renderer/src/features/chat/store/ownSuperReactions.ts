// As super reações que este app acabou de mandar: já animaram no clique, então o
// eco do WS não anima de novo (nem se a pessoa tirou a reação antes de ele
// chegar). A que mandei de outro aparelho não passa por aqui e anima.

/** Até quando um evento ainda pode ser o eco do meu clique. */
export const OWN_ECHO_MS = 15_000

const sentAt = new Map<string, number>()

const keyOf = (messageId: string, emoji: string): string => `${messageId} ${emoji}`

export function markOwnSuper(messageId: string, emoji: string, now = Date.now()): void {
  for (const [key, at] of sentAt) if (now - at > OWN_ECHO_MS) sentAt.delete(key)
  sentAt.set(keyOf(messageId, emoji), now)
}

export function isOwnSuperEcho(messageId: string, emoji: string, now = Date.now()): boolean {
  const at = sentAt.get(keyOf(messageId, emoji))
  return at !== undefined && now - at <= OWN_ECHO_MS
}
