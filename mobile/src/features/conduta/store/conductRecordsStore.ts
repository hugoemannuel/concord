// Cópia do desktop (frontend/src/renderer/src/features/conduta/store/conductRecordsStore.ts): mantenha os dois iguais.
import { create } from 'zustand'
import { listServerRecords, withdrawRecord, type ServerConductRecord } from '../api/conduta'

interface ConductRecordsState {
  /** Os registros que cada servidor fez (ausente = não carregou). */
  byServer: Record<string, ServerConductRecord[] | undefined>
  load: (serverId: string) => Promise<void>
  withdraw: (serverId: string, recordId: string) => Promise<void>
  /** Saiu da conta: esquece tudo. */
  reset: () => void
}

/** Os registros de má conduta do servidor, vistos na aba Banimentos (ADR 0100). */
export const useConductRecordsStore = create<ConductRecordsState>()((set) => ({
  byServer: {},
  load: async (serverId) => {
    const records = await listServerRecords(serverId)
    set((s) => ({ byServer: { ...s.byServer, [serverId]: records } }))
  },
  withdraw: async (serverId, recordId) => {
    await withdrawRecord(serverId, recordId)
    set((s) => ({
      byServer: { ...s.byServer, [serverId]: s.byServer[serverId]?.filter((r) => r.id !== recordId) }
    }))
  },
  reset: () => set({ byServer: {} })
}))
