import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Avisos de pedidos que cada conta dispensou neste aparelho: quantos pedidos
 * havia quando a pessoa clicou no X. Passou disso, chegou pedido novo e o aviso volta.
 */
interface DismissedPendingState {
  /** `conta:servidor` → pedidos já vistos. */
  seen: Record<string, number>
  dismiss: (userId: string, serverId: string, count: number) => void
  /** Pedido respondido abaixa o que já foi visto, senão o próximo passaria batido. */
  settle: (userId: string, counts: Record<string, number>) => void
}

export const dismissedKey = (userId: string, serverId: string): string => `${userId}:${serverId}`

export const useDismissedPendingStore = create<DismissedPendingState>()(
  persist(
    (set) => ({
      seen: {},
      dismiss: (userId, serverId, count) =>
        set((s) => ({ seen: { ...s.seen, [dismissedKey(userId, serverId)]: count } })),
      settle: (userId, counts) => set((s) => ({ seen: settleSeen(s.seen, `${userId}:`, counts) }))
    }),
    { name: 'concord-dismissed-join-requests', partialize: (s) => ({ seen: s.seen }) }
  )
)

function settleSeen(
  seen: Record<string, number>,
  mine: string,
  counts: Record<string, number>
): Record<string, number> {
  const next: Record<string, number> = {}
  for (const [key, n] of Object.entries(seen)) {
    const left = key.startsWith(mine) ? Math.min(n, counts[key.slice(mine.length)] ?? 0) : n
    if (left > 0) next[key] = left
  }
  return next
}
