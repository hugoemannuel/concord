import { create } from 'zustand'
import { deletePlugin, fetchMyPlugins } from '../api/authoring'
import type { Plugin } from '../api/plugins'

interface MyPluginsState {
  /** null = ainda não carregou. */
  plugins: Plugin[] | null
  failed: boolean
  load: () => Promise<void>
  /** Põe a ficha nova (ou mudada) no topo da lista. */
  keep: (plugin: Plugin) => void
  remove: (pluginId: string) => Promise<void>
}

const without = (list: Plugin[] | null, id: string): Plugin[] => (list ?? []).filter((p) => p.id !== id)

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
  keep: (plugin) => set((s) => ({ plugins: [plugin, ...without(s.plugins, plugin.id)] })),
  async remove(pluginId) {
    await deletePlugin(pluginId)
    set((s) => ({ plugins: without(s.plugins, pluginId) }))
  }
}))
