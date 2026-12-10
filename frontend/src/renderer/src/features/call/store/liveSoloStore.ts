import { create } from 'zustand'

// "Só esta": com várias lives assistidas, só o som da escolhida toca (só para
// mim). Vale para a call atual; quem aplica é o CallOverlay (remoteAudioEntries).

interface LiveSoloState {
  /** Id de quem transmite a live em solo, ou null (todas tocam). */
  soloId: string | null
  /** Liga o solo nessa live; se já é ela, volta a ouvir todas. */
  toggle: (userId: string) => void
  /** Esquece o solo se a live dele acabou. */
  prune: (sharers: string[]) => void
}

export const useLiveSoloStore = create<LiveSoloState>()((set, get) => ({
  soloId: null,
  toggle: (userId) => set({ soloId: get().soloId === userId ? null : userId }),
  prune: (sharers) => {
    const { soloId } = get()
    if (soloId !== null && !sharers.includes(soloId)) set({ soloId: null })
  }
}))
