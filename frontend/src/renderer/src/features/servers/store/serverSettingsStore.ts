import { create } from 'zustand'
import type { ServerSettingsSectionId } from '../lib/serverSettingsNav'

// Configurações do servidor em tela cheia (menu do nome do servidor).

interface ServerSettingsState {
  open: boolean
  section: ServerSettingsSectionId
  /** Abriram por um atalho desta seção (no celular, pula a lista). */
  direct: boolean
  openSettings: (section?: ServerSettingsSectionId) => void
  goTo: (section: ServerSettingsSectionId) => void
  close: () => void
}

export const useServerSettingsStore = create<ServerSettingsState>()((set) => ({
  open: false,
  section: 'overview',
  direct: false,
  openSettings: (section) =>
    set({ open: true, section: section ?? 'overview', direct: section !== undefined }),
  goTo: (section) => set({ section }),
  close: () => set({ open: false })
}))
