import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'

/** Como a pessoa vê os posts. Vale para todos os fóruns e fica guardado no aparelho. */
export type ForumLayout = 'list' | 'gallery'

const KEY = 'salinha.forum-layout'

function load(): ForumLayout {
  try {
    return SecureStore.getItem(KEY) === 'gallery' ? 'gallery' : 'list'
  } catch {
    return 'list'
  }
}

interface ForumLayoutState {
  layout: ForumLayout
  setLayout: (layout: ForumLayout) => void
}

export const useForumLayoutStore = create<ForumLayoutState>()((set) => ({
  layout: load(),
  setLayout: (layout) => {
    set({ layout })
    SecureStore.setItemAsync(KEY, layout).catch(() => undefined)
  }
}))
