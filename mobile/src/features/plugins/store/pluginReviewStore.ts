// Porte do desktop (frontend/src/renderer/src/features/plugins/store/pluginReviewStore.ts).
import { create } from 'zustand'
import { useAuthStore } from '../../auth/store/authStore'
import type { Plugin } from '../api/plugins'
import { fetchReviewQueue, resolvePluginReports, reviewPlugin, type PluginReport, type ReviewDecision } from '../api/review'

interface PluginReviewState {
  /** null = ainda não carregou. */
  pending: Plugin[] | null
  reports: PluginReport[]
  failed: boolean
  busy: boolean
  load: () => Promise<void>
  decide: (pluginId: string, decision: ReviewDecision) => Promise<Plugin>
  resolveReports: (pluginId: string) => Promise<void>
}

const EMPTY = { pending: null, reports: [], failed: false, busy: false }

/** A fila do time: plugins esperando decisão e denúncias em aberto. */
export const usePluginReviewStore = create<PluginReviewState>()((set, get) => ({
  ...EMPTY,

  load: async () => {
    const account = useAuthStore.getState().user?.id
    set({ busy: true })
    const queue = await fetchReviewQueue().catch(() => null)
    if (useAuthStore.getState().user?.id !== account) return
    set(queue ? { ...queue, failed: false, busy: false } : { failed: true, busy: false })
  },

  decide: async (pluginId, decision) => {
    try {
      return await reviewPlugin(pluginId, decision)
    } finally {
      // Também na recusa: se o autor mandou outra versão no meio, o cartão a mostra.
      await get().load()
    }
  },

  resolveReports: async (pluginId) => {
    await resolvePluginReports(pluginId)
    set((s) => ({ reports: s.reports.filter((r) => r.plugin_id !== pluginId) }))
  }
}))

// Outra conta não herda a fila desta.
useAuthStore.subscribe((now, before) => {
  if (now.user?.id !== before.user?.id) usePluginReviewStore.setState(EMPTY)
})

/** O dado do cartão na Área do time; null enquanto não carregou. */
export function reviewStat(pending: Plugin[] | null, reports: number): string | null {
  if (!pending) return null
  const queue = pending.length === 1 ? '1 esperando' : `${pending.length} esperando`
  if (reports === 0) return queue
  return `${queue}, ${reports === 1 ? '1 denúncia' : `${reports} denúncias`}`
}
