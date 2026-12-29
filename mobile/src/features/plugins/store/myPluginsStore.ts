// Cópia do desktop (frontend/src/renderer/src/features/plugins/store/myPluginsStore.ts): sem criar, a ficha mudada fica no lugar dela.
import { create } from 'zustand'
import { deletePlugin, fetchMyPlugins } from '../api/authoring'
import type { Plugin } from '../api/plugins'

interface MyPluginsState {
  /** null = ainda não carregou. */
  plugins: Plugin[] | null
  failed: boolean
  load: () => Promise<void>
  /** Troca a ficha que mudou, sem mexer na ordem. */
  replace: (plugin: Plugin) => void
  remove: (pluginId: string) => Promise<void>
}

/** Os plugins que a pessoa criou (Configurações → Plugins). */
export const useMyPluginsStore = create<MyPluginsState>((set) => ({
  plugins: null,
  failed: false,
  async load() {
    try {
      set({ plugins: await fetchMyPlugins(), failed: false })
    } catch {
      set({ failed: true })
    }
  },
  replace: (plugin) => set((s) => ({ plugins: (s.plugins ?? []).map((p) => (p.id === plugin.id ? plugin : p)) })),
  async remove(pluginId) {
    await deletePlugin(pluginId)
    set((s) => ({ plugins: (s.plugins ?? []).filter((p) => p.id !== pluginId) }))
  }
}))
