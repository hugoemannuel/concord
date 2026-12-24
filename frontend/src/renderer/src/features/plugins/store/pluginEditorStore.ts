import { create } from 'zustand'
import { createPlugin, fetchVersion, publishVersion } from '../api/authoring'
import type { Plugin } from '../api/plugins'
import type { PluginSourceCode } from '../lib/ai/source'
import { useMyPluginsStore } from './myPluginsStore'

export const EMPTY_SOURCE: PluginSourceCode = {
  html: '',
  name: '',
  description: '',
  icon: 'quebra-cabeca',
  permissions: []
}

interface EditorState {
  /** O que está sendo escrito; null = o editor está fechado. */
  draft: PluginSourceCode | null
  /** A ficha salva; null = plugin novo. */
  plugin: Plugin | null
  /** O que está salvo, para saber se há mudança. */
  saved: PluginSourceCode | null
  openNew: (source: PluginSourceCode) => void
  /** Abre uma versão guardada (a última, se não disser qual). */
  openPlugin: (plugin: Plugin, version?: number) => Promise<void>
  change: (patch: Partial<PluginSourceCode>) => void
  setPlugin: (plugin: Plugin) => void
  save: () => Promise<Plugin>
  close: () => void
}

/**
 * O editor de plugins. Fica fora do componente: fechar as Configurações para
 * olhar o canal não perde o que a pessoa escreveu.
 */
export const usePluginEditorStore = create<EditorState>((set, get) => ({
  draft: null,
  plugin: null,
  saved: null,
  openNew: (source) => set({ draft: source, plugin: null, saved: null }),
  async openPlugin(plugin, version = plugin.version) {
    const { html, name, description, icon, permissions } = await fetchVersion(plugin.id, version)
    const source = { html, name, description, icon, permissions }
    // Uma versão antiga aberta é uma mudança a salvar: salvar a põe no ar de novo.
    set({ plugin, draft: source, saved: version === plugin.version ? source : null })
  },
  change: (patch) => set((s) => (s.draft ? { draft: { ...s.draft, ...patch } } : {})),
  setPlugin(plugin) {
    useMyPluginsStore.getState().keep(plugin)
    if (get().plugin?.id === plugin.id) set({ plugin })
  },
  async save() {
    const { draft, plugin } = get()
    if (!draft) throw new Error('editor fechado')
    const saved = plugin ? await publishVersion(plugin.id, draft) : await createPlugin(draft)
    useMyPluginsStore.getState().keep(saved)
    // Quem trocou de plugin enquanto salvava fica no que abriu.
    if (get().draft && get().plugin === plugin) set({ plugin: saved, saved: draft })
    return saved
  },
  close: () => set({ draft: null, plugin: null, saved: null })
}))

/** Há algo escrito que ainda não foi salvo? */
export const editorDirty = (s: Pick<EditorState, 'draft' | 'saved'>): boolean =>
  s.draft !== null && JSON.stringify(s.draft) !== JSON.stringify(s.saved)
