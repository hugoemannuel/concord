import { create } from 'zustand'

/** "Ouvir só esta live": com várias transmissões abertas, só o som da escolhida toca, só para mim. Vale para a chamada atual. */
interface LiveSoloState {
  /** Quem transmite a live que eu quero ouvir, ou null (todas tocam). */
  soloId: string | null
  /** Escolhe essa live; se já é ela, volta a ouvir todas. */
  toggle: (userId: string) => void
  /** A live escolhida acabou ou parei de assistir: volta a ouvir todas. */
  prune: (watching: string[]) => void
}

export const useLiveSoloStore = create<LiveSoloState>()((set, get) => ({
  soloId: null,
  toggle: (userId) => set({ soloId: get().soloId === userId ? null : userId }),
  prune: (watching) => {
    const { soloId } = get()
    if (soloId !== null && !watching.includes(soloId)) set({ soloId: null })
  }
}))
