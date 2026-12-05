import { create } from 'zustand'
import { fetchMyEmojis } from '../api/emojis'
import type { EmojiGroup } from '../lib/customEmojiSections'

interface CustomEmojisState {
  groups: EmojiGroup[]
  /** Relê ao abrir o seletor; sem rede, fica o que já tinha. */
  load: () => Promise<void>
}

export const useCustomEmojisStore = create<CustomEmojisState>()((set) => ({
  groups: [],
  load: async () => {
    try {
      set({ groups: await fetchMyEmojis() })
    } catch {
      // mantém a lista anterior
    }
  }
}))
