// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/api/authoring.ts): sem criar nem editar código, que é no computador.
import { request } from '../../../shared/api/client'
import { readPlugin, type Plugin } from './plugins'

const plugin = async (raw: Promise<Partial<Plugin>>): Promise<Plugin> => readPlugin(await raw)

export async function fetchMyPlugins(): Promise<Plugin[]> {
  return (await request<Partial<Plugin>[]>('/plugins/mine')).map((p) => readPlugin(p))
}

export const deletePlugin = (pluginId: string): Promise<void> => request(`/plugins/${pluginId}`, { method: 'DELETE' })

export const setPluginLink = (pluginId: string, enabled: boolean): Promise<Plugin> =>
  plugin(request(`/plugins/${pluginId}`, { method: 'PATCH', body: JSON.stringify({ link_enabled: enabled }) }))

export const requestListing = (pluginId: string): Promise<Plugin> => plugin(request(`/plugins/${pluginId}/listing`, { method: 'POST' }))

export const cancelListing = (pluginId: string): Promise<Plugin> => plugin(request(`/plugins/${pluginId}/listing`, { method: 'DELETE' }))
