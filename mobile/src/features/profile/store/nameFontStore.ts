import { isLoaded, loadAsync } from 'expo-font'
import { create } from 'zustand'
import { NAME_FONT_FILES, nameFontFamily } from '../lib/name/nameFonts'

interface NameFontState {
  /** Fontes prontas para usar. */
  ready: Record<string, true>
  /** Carrega a fonte na primeira vez que um nome precisa dela; sem ela, o nome sai na letra do app. */
  need: (id: string) => void
}

const loading = new Set<string>()

export const useNameFontStore = create<NameFontState>((set, get) => ({
  ready: {},
  need: (id) => {
    const file = NAME_FONT_FILES[id]
    if (!file || get().ready[id] || loading.has(id)) return
    const family = nameFontFamily(id)
    const done = (): void => set((s) => ({ ready: { ...s.ready, [id]: true } }))
    if (isLoaded(family)) return done()
    loading.add(id)
    loadAsync({ [family]: file })
      .then(done, () => undefined)
      .finally(() => loading.delete(id))
  }
}))
