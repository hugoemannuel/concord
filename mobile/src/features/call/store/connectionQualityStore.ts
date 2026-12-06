import { create } from 'zustand'
import type { CallQuality } from '../lib/connectionQuality'

/** A qualidade da conexão de cada pessoa na chamada (eu inclusive), pelo id. */
interface ConnectionQualityState {
  byUser: Record<string, CallQuality>
  set: (userId: string, quality: CallQuality) => void
  reset: () => void
}

export const useConnectionQualityStore = create<ConnectionQualityState>()((set) => ({
  byUser: {},
  set: (userId, quality) => set((s) => (s.byUser[userId] === quality ? s : { byUser: { ...s.byUser, [userId]: quality } })),
  reset: () => set({ byUser: {} })
}))
