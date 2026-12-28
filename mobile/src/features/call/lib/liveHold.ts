/** Quanto a transmissão que assisto espera a janela nova, como no desktop (docs/adr/0150). */
export const SWITCH_HOLD_MS = 12_000

/**
 * O lugar das transmissões que sumiram da sala de mídia mas seguem ao vivo na chamada: quem transmite está trocando a
 * janela, e a nova entra sozinha. Cada uma espera um tempo só; passado ele, `onExpire` avisa e ela sai.
 */
export function createLiveHold(onExpire: () => void, ms = SWITCH_HOLD_MS) {
  const held = new Map<string, ReturnType<typeof setTimeout> | 'expired'>()
  const release = (userId: string): void => {
    const timer = held.get(userId)
    if (timer !== 'expired') clearTimeout(timer)
    held.delete(userId)
  }
  const hold = (userId: string): void => {
    const timer = setTimeout(() => {
      held.set(userId, 'expired')
      onExpire()
    }, ms)
    held.set(userId, timer)
  }
  return {
    /** Segura estas (e solta as outras); devolve as que ainda estão no prazo. */
    keep(userIds: string[]): string[] {
      for (const userId of [...held.keys()]) if (!userIds.includes(userId)) release(userId)
      for (const userId of userIds) if (!held.has(userId)) hold(userId)
      return userIds.filter((userId) => held.get(userId) !== 'expired')
    }
  }
}
