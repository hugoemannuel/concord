import { create } from 'zustand'

/** Como a pessoa vê os posts. Vale para todos os fóruns e fica guardado no aparelho. */
export type ForumLayout = 'list' | 'gallery'

const STORAGE_KEY = 'concord:forum-layout'

function readLayout(): ForumLayout {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'gallery' ? 'gallery' : 'list'
  } catch {
    return 'list'
  }
}

interface ForumLayoutState {
  layout: ForumLayout
  setLayout: (layout: ForumLayout) => void
}

export const useForumLayoutStore = create<ForumLayoutState>((set) => ({
  layout: readLayout(),
  setLayout: (layout) => {
    set({ layout })
    try {
      localStorage.setItem(STORAGE_KEY, layout)
    } catch {
      // Sem armazenamento (janela anônima cheia): vale só até fechar.
    }
  }
}))
