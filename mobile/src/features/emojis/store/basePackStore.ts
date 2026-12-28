import { create } from 'zustand'
import { EMOTE_CATEGORIES, type EmoteCategory } from '../../chat/lib/emotes'
import { fetchBasePack } from '../api/emojis'
import { basePackToCategories } from '../lib/baseEmojis'

interface BasePackState {
  /** Os emojis comuns; até o servidor responder (ou sem rede), os poucos que vêm no app. */
  categories: EmoteCategory[]
  ensure: () => Promise<void>
}

let loading: Promise<void> | null = null

export const useBasePackStore = create<BasePackState>()((set, get) => ({
  categories: EMOTE_CATEGORIES,
  ensure: () => {
    if (get().categories !== EMOTE_CATEGORIES) return Promise.resolve()
    loading ??= fetchBasePack()
      .then((pack) => set({ categories: basePackToCategories(pack) }))
      // Sem rede: tenta de novo na próxima vez que abrir.
      .catch(() => {})
      .finally(() => {
        loading = null
      })
    return loading
  }
}))
