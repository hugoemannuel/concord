import { create } from 'zustand'
import type { Plugin } from '../api/plugins'
import {
  fetchReviewQueue,
  resolvePluginReports,
  reviewPlugin,
  type PluginReport,
  type ReviewDecision
} from '../api/review'

interface PluginReviewState {
  /** null = ainda não carregou (ou quem pediu não é do time). */
  pending: Plugin[] | null
  reports: PluginReport[]
  failed: boolean
  load: () => Promise<void>
  decide: (pluginId: string, decision: ReviewDecision) => Promise<Plugin>
  resolveReports: (pluginId: string) => Promise<void>
}

/** A fila do time: plugins esperando decisão e denúncias em aberto. */
export const usePluginReviewStore = create<PluginReviewState>((set, get) => ({
  pending: null,
  reports: [],
  failed: false,
  async load() {
    try {
      set({ ...(await fetchReviewQueue()), failed: false })
    } catch {
      set({ failed: true })
    }
  },
  async decide(pluginId, decision) {
    try {
      return await reviewPlugin(pluginId, decision)
    } finally {
      // Também na recusa: se o autor mandou outra versão no meio, o cartão a mostra.
      await get().load()
    }
  },
  async resolveReports(pluginId) {
    await resolvePluginReports(pluginId)
    set((s) => ({ reports: s.reports.filter((r) => r.plugin_id !== pluginId) }))
  }
}))

/** O dado do card na Área do time; null enquanto não carregou. */
export function reviewStat(pending: Plugin[] | null, reports: number): string | null {
  if (!pending) return null
  const queue = pending.length === 1 ? '1 esperando' : `${pending.length} esperando`
  if (reports === 0) return queue
  return `${queue}, ${reports === 1 ? '1 denúncia' : `${reports} denúncias`}`
}
