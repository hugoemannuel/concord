import { create } from 'zustand'
import type { CallUser } from '../lib/callTypes'

/**
 * As transmissões segundo o servidor (`call:screen`), e não segundo a sala de mídia: quem está ao vivo e quem assiste
 * cada uma. A diferença entre as duas é o que separa "acabou" de "está trocando de janela" (docs/adr/0150).
 */
interface AnnouncedLivesState {
  live: string[]
  watchers: Record<string, CallUser[]>
  setLive: (userId: string, on: boolean) => void
  setWatchers: (sharerId: string, watchers: CallUser[]) => void
  /** Saiu da chamada: some das transmissões e de quem assiste. */
  removePerson: (userId: string) => void
  replace: (live: string[], watchers: Record<string, CallUser[]>) => void
  reset: () => void
}

export const useAnnouncedLivesStore = create<AnnouncedLivesState>()((set) => ({
  live: [],
  watchers: {},
  setLive: (userId, on) =>
    set((s) => {
      const live = s.live.filter((id) => id !== userId)
      if (on) return { live: [...live, userId] }
      const { [userId]: _over, ...watchers } = s.watchers
      return { live, watchers }
    }),
  setWatchers: (sharerId, watchers) => set((s) => ({ watchers: { ...s.watchers, [sharerId]: watchers } })),
  removePerson: (userId) =>
    set((s) => ({
      live: s.live.filter((id) => id !== userId),
      watchers: Object.fromEntries(
        Object.entries(s.watchers)
          .filter(([sharerId]) => sharerId !== userId)
          .map(([sharerId, list]) => [sharerId, list.filter((w) => w.id !== userId)])
      )
    })),
  replace: (live, watchers) => set({ live, watchers }),
  reset: () => set({ live: [], watchers: {} })
}))
