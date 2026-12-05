import { create } from 'zustand'

export interface LevelBannerRequest {
  level: number
  previous: number
  /** Muda a cada subida: duas seguidas reiniciam a faixa. */
  key: number
  /** Nome de quem é, quando é a de outra pessoa (tocou no selo dela). */
  name?: string
}

interface LevelBannerState {
  banner: LevelBannerRequest | null
  show: (level: number, previous: number, name?: string) => void
  clear: () => void
}

let seq = 0

/** A faixa "Você subiu de nível!" no topo, a cada nível (a cena em tela cheia é só dos marcos). */
export const useLevelBannerStore = create<LevelBannerState>()((set) => ({
  banner: null,
  show: (level, previous, name) => {
    if (level <= previous) return
    set({ banner: { level, previous, key: ++seq, name } })
  },
  clear: () => set({ banner: null })
}))
