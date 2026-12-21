import { create } from 'zustand'
import { DEFAULT_APP_ICON, type AppIconId } from '../../../../../shared/appIcons'
import { showToast } from '../../../shared/store/toastStore'
import { applyFavicon, readWebIcon, saveWebIcon } from '../lib/webFavicon'

// O ícone do app neste aparelho. No desktop quem guarda e aplica é o main
// (janela, barra e bandeja); no navegador, a própria aba.

interface AppIconState {
  icon: AppIconId
  load: () => Promise<void>
  choose: (icon: AppIconId) => Promise<void>
}

export const useAppIconStore = create<AppIconState>()((set, get) => ({
  icon: DEFAULT_APP_ICON,

  load: async () => {
    const desktop = window.api?.appIcon
    set({ icon: desktop ? await desktop.get() : readWebIcon() })
  },

  choose: async (icon) => {
    const before = get().icon
    set({ icon })
    const desktop = window.api?.appIcon
    if (!desktop) {
      saveWebIcon(icon)
      applyFavicon(icon)
      return
    }
    const kept = await desktop.set(icon).catch(() => null)
    if (kept) return
    set({ icon: before })
    showToast.error('Não deu para trocar o ícone. Tente de novo.')
  }
}))
