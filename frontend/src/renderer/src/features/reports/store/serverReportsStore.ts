import { create } from 'zustand'
import {
  fetchServerReports,
  fetchServerReportsCount,
  resolveServerReport,
  type ReportFilter,
  type ReportItem
} from '../api/reports'

interface ServerReportsState {
  byServer: Record<string, ReportItem[]>
  openCount: Record<string, number>
  activeFilter: Record<string, ReportFilter>
  load: (serverId: string, filter?: ReportFilter) => Promise<void>
  loadCount: (serverId: string) => Promise<void>
  resolve: (
    serverId: string,
    reportId: string,
    action: 'resolved' | 'dismissed',
    note: string
  ) => Promise<ReportItem>
}

export const useServerReportsStore = create<ServerReportsState>((set, get) => ({
  byServer: {},
  openCount: {},
  activeFilter: {},
  load: async (serverId, filter) => {
    const list = await fetchServerReports(serverId, filter)
    set((s) => ({
      byServer: { ...s.byServer, [serverId]: list },
      activeFilter: { ...s.activeFilter, [serverId]: filter ?? {} }
    }))
  },
  loadCount: async (serverId) => {
    const res = await fetchServerReportsCount(serverId)
    set((s) => ({ openCount: { ...s.openCount, [serverId]: res.open_count } }))
  },
  resolve: async (serverId, reportId, action, note) => {
    const updated = await resolveServerReport(serverId, reportId, action, note)
    const statusFilter = get().activeFilter[serverId]?.status
    set((s) => {
      const current = s.byServer[serverId] ?? []
      const nextList =
        statusFilter && statusFilter !== updated.status
          ? current.filter((r) => r.id !== reportId)
          : current.map((r) => (r.id === reportId ? updated : r))
      const prevCount = s.openCount[serverId] ?? 0
      return {
        byServer: { ...s.byServer, [serverId]: nextList },
        openCount: { ...s.openCount, [serverId]: Math.max(0, prevCount - 1) }
      }
    })
    return updated
  }
}))
