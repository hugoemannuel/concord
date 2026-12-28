// Cópia do desktop (frontend/src/renderer/src/features/joinrequests/store/pendingCountsStore.ts): aqui com reset, ao sair da conta.
import { create } from 'zustand'
import { fetchPendingCounts } from '../api/joinRequests'

/** Quantos pedidos de entrada esperam em cada servidor que eu administro (selos fora das configurações). */
interface PendingCountsState {
  counts: Record<string, number>
  load: () => Promise<void>
  reset: () => void
}

// Pedidos em sequência disparam várias leituras: só a última vale.
let latest = 0

export const usePendingCountsStore = create<PendingCountsState>((set) => ({
  counts: {},
  reset: () => {
    latest++
    set({ counts: {} })
  },
  load: async () => {
    const turn = ++latest
    try {
      const counts = await fetchPendingCounts()
      if (turn === latest) set({ counts })
    } catch {
      // Servidor antigo sem a rota, ou sem rede: fica como estava.
    }
  }
}))
