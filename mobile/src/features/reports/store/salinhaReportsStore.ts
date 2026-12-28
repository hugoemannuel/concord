// Porte do desktop (frontend/src/renderer/src/features/reports/store/salinhaReportsStore.ts). Aqui a resposta de um
// filtro que já não é o atual é descartada, e sem rede a contagem fica como estava.
import { create } from 'zustand'
import { fetchSalinhaReports, fetchSalinhaSummary, resolveSalinhaReport, type ReportFilter, type ReportItem } from '../api/reports'

interface SalinhaReportsState {
  summaryLoaded: boolean
  openCount: number
  /** null = a tela não está aberta (ou ainda não carregou). */
  reports: ReportItem[] | null
  activeFilter: ReportFilter
  loadSummary: () => Promise<void>
  load: (filter?: ReportFilter) => Promise<void>
  resolve: (reportId: string, action: 'resolved' | 'dismissed', note: string) => Promise<ReportItem>
  /** Saiu da tela: o evento de tempo real para de buscar a fila. */
  close: () => void
}

let latest = 0

function afterResolve(current: ReportItem[], updated: ReportItem, filter: ReportFilter): ReportItem[] {
  if (filter.status && filter.status !== updated.status) return current.filter((r) => r.id !== updated.id)
  return current.map((r) => (r.id === updated.id ? updated : r))
}

export const useSalinhaReportsStore = create<SalinhaReportsState>()((set) => ({
  summaryLoaded: false,
  openCount: 0,
  reports: null,
  activeFilter: {},

  loadSummary: async () => {
    try {
      const { open_count } = await fetchSalinhaSummary()
      set({ openCount: open_count, summaryLoaded: true })
    } catch {
      // Sem rede: fica com o que tinha.
    }
  },

  load: async (filter = {}) => {
    const mine = ++latest
    const list = await fetchSalinhaReports(filter)
    if (mine === latest) set({ reports: list, activeFilter: filter })
  },

  resolve: async (reportId, action, note) => {
    const updated = await resolveSalinhaReport(reportId, action, note)
    set((s) => ({
      reports: s.reports && afterResolve(s.reports, updated, s.activeFilter),
      openCount: Math.max(0, s.openCount - 1)
    }))
    return updated
  },

  close: () => {
    latest++
    set({ reports: null, activeFilter: {} })
  }
}))
