import { create } from 'zustand'
import type {
  MessageReportTarget,
  ProfileReportTarget,
  ReportModalTarget,
  ServerReportTarget
} from '../lib/reportMeta'

interface ReportModalState {
  target: ReportModalTarget | null
  openMessage: (target: Omit<MessageReportTarget, 'kind'>) => void
  openProfile: (target: Omit<ProfileReportTarget, 'kind'>) => void
  openServer: (target: Omit<ServerReportTarget, 'kind'>) => void
  close: () => void
}

export const useReportModalStore = create<ReportModalState>((set) => ({
  target: null,
  openMessage: (target) => set({ target: { kind: 'message', ...target } }),
  openProfile: (target) => set({ target: { kind: 'profile', ...target } }),
  openServer: (target) => set({ target: { kind: 'server', ...target } }),
  close: () => set({ target: null })
}))
