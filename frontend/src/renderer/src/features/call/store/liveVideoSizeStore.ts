import { create } from 'zustand'

// Cada <video> de live de outra pessoa diz de que tamanho a imagem está na tela,
// em pixels de verdade (useLiveVideoSize). Quem escolhe a camada é lib/liveLayer.ts.

export interface LiveVideoSize {
  userId: string
  /** Lado menor da imagem, em pixels da tela; 0 = ainda sem tamanho. */
  side: number
}

interface LiveVideoSizeState {
  /** chave do <video> → de quem é a live e o tamanho dela. */
  videos: Record<string, LiveVideoSize>
  report: (key: string, userId: string, side: number) => void
  remove: (key: string) => void
}

export const useLiveVideoSizeStore = create<LiveVideoSizeState>((set, get) => ({
  videos: {},
  report: (key, userId, side) => {
    const current = get().videos[key]
    if (current?.userId === userId && current.side === side) return
    set({ videos: { ...get().videos, [key]: { userId, side } } })
  },
  remove: (key) => {
    if (!(key in get().videos)) return
    const videos = { ...get().videos }
    delete videos[key]
    set({ videos })
  }
}))
