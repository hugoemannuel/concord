import { request } from '../../../shared/api/client'
import type { PluginSourceCode } from '../lib/ai/source'
import type { PluginPermission } from '../lib/permissions'
import { readPlugin, type Plugin, type PluginIconName } from './plugins'

/** Uma versão guardada; o `html` só vem ao abrir. */
export interface PluginVersion {
  version: number
  name: string
  description: string
  icon: PluginIconName
  permissions: PluginPermission[]
  size: number
  created_at: string
  html?: string
}

const body = (source: PluginSourceCode): string => JSON.stringify({ source: 'hosted', ...source })

/** Página grande numa conexão lenta: mais tempo que o padrão. */
const UPLOAD = { method: 'POST', timeoutMs: 60_000 }

const plugin = async (raw: Promise<Partial<Plugin>>): Promise<Plugin> => readPlugin(await raw)

export async function fetchMyPlugins(): Promise<Plugin[]> {
  return (await request<Partial<Plugin>[]>('/plugins/mine')).map((p) => readPlugin(p))
}

export const createPlugin = (source: PluginSourceCode): Promise<Plugin> =>
  plugin(request('/plugins', { ...UPLOAD, body: body(source) }))

/** Editar é publicar uma versão nova. */
export const publishVersion = (pluginId: string, source: PluginSourceCode): Promise<Plugin> =>
  plugin(request(`/plugins/${pluginId}/versions`, { ...UPLOAD, body: body(source) }))

export const deletePlugin = (pluginId: string): Promise<void> => request(`/plugins/${pluginId}`, { method: 'DELETE' })

export const setPluginLink = (pluginId: string, enabled: boolean): Promise<Plugin> =>
  plugin(request(`/plugins/${pluginId}`, { method: 'PATCH', body: JSON.stringify({ link_enabled: enabled }) }))

export const requestListing = (pluginId: string): Promise<Plugin> =>
  plugin(request(`/plugins/${pluginId}/listing`, { method: 'POST' }))

export const cancelListing = (pluginId: string): Promise<Plugin> =>
  plugin(request(`/plugins/${pluginId}/listing`, { method: 'DELETE' }))

export const fetchVersions = (pluginId: string): Promise<PluginVersion[]> => request(`/plugins/${pluginId}/versions`)

export const fetchVersion = (pluginId: string, version: number): Promise<PluginVersion & { html: string }> =>
  request(`/plugins/${pluginId}/versions/${version}`)

/**
 * Guarda a página por alguns minutos, sem publicar; devolve o caminho para o iframe.
 * A do teste num canal (`test`) tem um lugar próprio: o editor não a derruba.
 */
export async function createPreview(
  page: Pick<PluginSourceCode, 'html' | 'permissions'>,
  test = false
): Promise<string> {
  const { path } = await request<{ path: string }>('/plugins/preview', {
    ...UPLOAD,
    body: JSON.stringify({ html: page.html, permissions: page.permissions, test })
  })
  return path
}
