// Cópia do desktop (frontend/src/renderer/src/features/appearance/store/customThemesStore.ts): aqui sem cópia local (as cores em uso ficam em shared/theme/savedTheme).
import { create } from 'zustand'
import { getAppThemes, saveAppThemes } from '../api/appThemes'
import {
  normalizeCustomThemes,
  upsertTheme,
  type CustomTheme
} from '../lib/customThemes'

/** Temas próprios (Configurações → Aparência): a lista fica na conta e vale em todo aparelho; qual está em uso é escolha de cada um. */
interface CustomThemesState {
  themes: CustomTheme[]
  saving: boolean
  error: string | null
  /** A lista da conta já chegou (vazia pode ser só falta de rede). */
  loaded: boolean
  load: () => Promise<void>
  /** Cria ou troca um tema; false se não deu para salvar na conta. */
  save: (theme: CustomTheme) => Promise<boolean>
  remove: (id: string) => Promise<boolean>
  reset: () => void
}

export const SAVE_ERROR = 'Não foi possível salvar na sua conta. Tente de novo.'

export const useCustomThemesStore = create<CustomThemesState>()((set, get) => {
  const apply = (themes: CustomTheme[]): void => {
    set({ themes })
  }

  const push = async (themes: CustomTheme[]): Promise<boolean> => {
    const before = get().themes
    apply(themes)
    set({ saving: true, error: null })
    try {
      const res = await saveAppThemes(themes)
      apply(normalizeCustomThemes(res.themes))
      return true
    } catch {
      set({ error: SAVE_ERROR, themes: before })
      return false
    } finally {
      set({ saving: false })
    }
  }

  return {
    themes: [],
    saving: false,
    error: null,
    loaded: false,

    load: async () => {
      try {
        apply(normalizeCustomThemes((await getAppThemes()).themes))
        set({ loaded: true })
      } catch {
        // Sem rede: fica o que já havia.
      }
    },

    save: (theme) => push(upsertTheme(get().themes, theme)),

    remove: (id) => push(get().themes.filter((t) => t.id !== id)),

    reset: () => set({ themes: [], saving: false, error: null, loaded: false })
  }
})
