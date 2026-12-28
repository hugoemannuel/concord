// Cópia do desktop (frontend/src/renderer/src/features/plugins/store/pluginsStore.ts): mantenha os dois iguais.
import { create } from 'zustand'
import {
  fetchCatalog,
  fetchServerPlugins,
  installPlugin,
  setPluginEnabled,
  uninstallPlugin,
  type Plugin,
  type ServerPlugin
} from '../api/plugins'
import type { PluginPermission } from '../lib/permissions'

interface PluginsState {
  byServer: Record<string, ServerPlugin[]>
  catalog: Plugin[] | null
  load: (serverId: string) => Promise<void>
  loadCatalog: () => Promise<void>
  /** `permissions`: o que a pessoa acabou de aceitar; sem ele, vale o que já havia aceitado. */
  toggle: (serverId: string, pluginId: string, enabled: boolean, permissions?: PluginPermission[]) => Promise<void>
  install: (serverId: string, pluginId: string) => Promise<void>
  uninstall: (serverId: string, pluginId: string) => Promise<void>
}

export const usePluginsStore = create<PluginsState>((set, get) => {
  const patch = (serverId: string, pluginId: string, change: Partial<ServerPlugin>): void =>
    set((s) => ({
      byServer: {
        ...s.byServer,
        [serverId]: (s.byServer[serverId] ?? []).map((p) => (p.id === pluginId ? { ...p, ...change } : p))
      }
    }))

  return {
    byServer: {},
    catalog: null,
    async load(serverId) {
      const list = await fetchServerPlugins(serverId)
      set((s) => ({ byServer: { ...s.byServer, [serverId]: list } }))
    },
    async loadCatalog() {
      set({ catalog: await fetchCatalog() })
    },
    async toggle(serverId, pluginId, enabled, permissions) {
      patch(serverId, pluginId, permissions ? { enabled, granted: permissions } : { enabled })
      try {
        await setPluginEnabled(serverId, pluginId, enabled, permissions)
      } catch (err) {
        // Não restaura um valor capturado (dois toggles seguidos se atropelariam): relê do servidor.
        await get().load(serverId).catch(() => undefined)
        throw err
      }
    },
    async install(serverId, pluginId) {
      await installPlugin(serverId, pluginId)
      await get().load(serverId)
    },
    async uninstall(serverId, pluginId) {
      await uninstallPlugin(serverId, pluginId)
      await get().load(serverId)
    }
  }
})
