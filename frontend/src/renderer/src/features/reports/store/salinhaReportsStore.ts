import { create } from 'zustand'
import {
  fetchSalinhaReports,
  fetchSalinhaSummary,
  resolveSalinhaReport,
  type ReportFilter,
  type ReportItem
} from '../api/reports'

interface SalinhaReportsState {
  canManage: boolean
  summaryLoaded: boolean
  openCount: number
  reports: ReportItem[] | null
  activeFilter: ReportFilter
  loadSummary: () => Promise<void>
  load: (filter?: ReportFilter) => Promise<void>
  resolve: (
    reportId: string,
    action: 'resolved' | 'dismissed',
    note: string
  ) => Promise<ReportItem>
}

export const useSalinhaReportsStore = create<SalinhaReportsState>((set, get) => ({
  canManage: false,
  summaryLoaded: false,
  openCount: 0,
  reports: null,
  activeFilter: {},
  loadSummary: async () => {
    try {
      const res = await fetchSalinhaSummary()
      set({ canManage: res.can_manage, openCount: res.open_count, summaryLoaded: true })
    } catch {
      set({ canManage: false, openCount: 0, summaryLoaded: true })
    }
  },
  load: async (filter) => {
    const list = await fetchSalinhaReports(filter)
    set({ reports: list, activeFilter: filter ?? {} })
  },
  resolve: async (reportId, action, note) => {
    const updated = await resolveSalinhaReport(reportId, action, note)
    const statusFilter = get().activeFilter.status
    set((s) => {
      const current = s.reports ?? []
      const nextList =
        statusFilter && statusFilter !== updated.status
          ? current.filter((r) => r.id !== reportId)
          : current.map((r) => (r.id === reportId ? updated : r))
      return {
        reports: nextList,
        openCount: Math.max(0, s.openCount - 1)
      }
    })
    return updated
  }
}))
