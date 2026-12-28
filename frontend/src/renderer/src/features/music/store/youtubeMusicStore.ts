import { create } from 'zustand'

interface YouTubeMusicStore {
  /** Música (id do pedido) que parei de ouvir só para mim; a próxima toca normalmente. */
  stoppedId: string | null
  stop: (itemId: string) => void
  resume: () => void
}

export const useYouTubeMusicStore = create<YouTubeMusicStore>((set) => ({
  stoppedId: null,
  stop: (stoppedId) => set({ stoppedId }),
  resume: () => set({ stoppedId: null })
}))
