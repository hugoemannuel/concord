import { create } from 'zustand'
import { createPreview, fetchVersion } from '../api/authoring'
import type { Plugin, ServerPlugin } from '../api/plugins'

interface PluginTestState {
  /** O plugin que o autor está testando nos canais, só para ele; null = nenhum. */
  testing: ServerPlugin | null
  start: (plugin: Plugin) => Promise<void>
  stop: () => void
}

/**
 * A última versão do autor, pronta para abrir: a que já está no ar pelo endereço
 * normal; a que espera o time, por uma prévia.
 */
async function latestVersion(plugin: Plugin): Promise<Pick<Plugin, 'panel_url' | 'permissions'>> {
  if (plugin.version === plugin.live_version) return plugin
  const { html, permissions } = await fetchVersion(plugin.id, plugin.version)
  return { panel_url: await createPreview({ html, permissions }, true), permissions }
}

export const usePluginTestStore = create<PluginTestState>((set) => ({
  testing: null,
  async start(plugin) {
    const { panel_url, permissions } = await latestVersion(plugin)
    set({ testing: { ...plugin, panel_url, permissions, granted: permissions, enabled: true } })
  },
  stop: () => set({ testing: null })
}))
