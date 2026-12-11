import { create } from 'zustand'

export interface LevelSceneRequest {
  level: number
  previous: number
  /** Muda a cada subida: duas seguidas remontam a cena. */
  key: number
}

interface LevelSceneState {
  scene: LevelSceneRequest | null
  /** Subi de `previous` para `level`: a página decide se tem cena (marco ou nível especial). */
  show: (level: number, previous: number) => void
  clear: () => void
}

let seq = 0

/** A cena de marco de nível em tela cheia (docs/adr/0083), uma de cada vez. */
export const useLevelSceneStore = create<LevelSceneState>()((set) => ({
  scene: null,
  show: (level, previous) => {
    if (level <= previous) return
    set({ scene: { level, previous, key: ++seq } })
  },
  clear: () => set({ scene: null })
}))
