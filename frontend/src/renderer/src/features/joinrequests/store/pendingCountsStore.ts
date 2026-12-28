import { create } from 'zustand'
import { useAuthStore } from '../../auth/store/authStore'
import { serverDetailFailed } from '../../servers/lib/serverDetails'
import { fetchPendingCounts } from '../api/joinRequests'
import { useDismissedPendingStore } from './dismissedPendingStore'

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
      if (turn !== latest) return
      useDismissedPendingStore.getState().settle(useAuthStore.getState().user?.id ?? '', counts)
      set({ counts })
    } catch (err) {
      // Servidor antigo sem a rota, ou sem rede: fica como estava.
      serverDetailFailed(err)
    }
  }
}))
