import { create } from 'zustand'

/** Transmissões de tela da chamada: quem está transmitindo, se eu estou e as que estou assistindo. */
interface ScreenShareState {
  /** Ids de quem está transmitindo a tela (eu inclusive). */
  sharers: string[]
  /** Eu estou transmitindo a minha tela. */
  sharing: boolean
  /** Quem estou assistindo, na ordem em que abri. */
  watching: string[]
  setSharers: (sharers: string[]) => void
  setSharing: (sharing: boolean) => void
  setWatching: (userIds: string[]) => void
  reset: () => void
}

export const useScreenShareStore = create<ScreenShareState>()((set) => ({
  sharers: [],
  sharing: false,
  watching: [],
  // A transmissão que eu assistia acabou: a tela de assistir fecha sozinha.
  setSharers: (sharers) => set((s) => ({ sharers, watching: s.watching.filter((id) => sharers.includes(id)) })),
  setSharing: (sharing) => set({ sharing }),
  setWatching: (watching) => set({ watching }),
  reset: () => set({ sharers: [], sharing: false, watching: [] })
}))
