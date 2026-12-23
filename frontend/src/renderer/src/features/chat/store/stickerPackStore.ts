import { create } from 'zustand'
import { fetchStickerPacks, type StickerPack } from '../api/stickers'

interface StickerPackState {
  /** Os pacotes do app que estão na temporada. */
  packs: StickerPack[]
  load: () => Promise<void>
}

export const useStickerPackStore = create<StickerPackState>((set) => ({
  packs: [],
  load: async () => {
    try {
      set({ packs: await fetchStickerPacks() })
    } catch {
      // Sem rede ou servidor antigo (sem a rota): fica com o que já tinha.
    }
  }
}))
