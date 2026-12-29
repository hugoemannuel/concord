import { create } from 'zustand'

/** Largura ÷ altura de cada transmissão que chegou, para o desenho cair no lugar certo da imagem. */
interface LiveAspectState {
  byUser: Record<string, number>
  set: (userId: string, size: { width: number; height: number } | undefined) => void
}

export const DEFAULT_ASPECT = 16 / 9

export const useLiveAspectStore = create<LiveAspectState>()((set) => ({
  byUser: {},
  set: (userId, size) => {
    if (size && size.width > 0 && size.height > 0) set((s) => ({ byUser: { ...s.byUser, [userId]: size.width / size.height } }))
  }
}))
