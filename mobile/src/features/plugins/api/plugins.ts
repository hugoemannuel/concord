// Cópia do desktop (frontend/src/renderer/src/features/plugins/api/plugins.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'
import { isPluginPermission, type PluginPermission } from '../lib/permissions'

export type PluginStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'removed'

/** url: página no endereço do autor; hosted: página guardada na Salinha. */
export type PluginSource = 'url' | 'hosted'

export const PLUGIN_ICONS = [
  'quebra-cabeca',
  'enquete',
  'relogio',
  'dado',
  'estrela',
  'jogo',
  'bola',
  'musica',
  'calendario',
  'grafico'
] as const

export type PluginIconName = (typeof PLUGIN_ICONS)[number]

export interface Plugin {
  id: string
  name: string
  description: string
  panel_url: string
  icon: PluginIconName
  author_id: string
  author_username: string
  status: PluginStatus
  source: PluginSource
  /** A última versão que o autor publicou. */
  version: number
  /** A versão que os servidores usam. */
  live_version: number
  /** A versão que espera o time (só o autor e o time recebem). */
  review_version: number | null
  /** O recado do time (só o autor e o time recebem). */
  review_note: string | null
  permissions: PluginPermission[]
  link_enabled: boolean
}

/** Plugin instalado e no ar num servidor; `enabled` e `granted` são de quem está logado. */
export interface ServerPlugin extends Plugin {
  enabled: boolean
  /** As permissões que a pessoa aceitou ao ligar. */
  granted: PluginPermission[]
}

/** Só as permissões que este app conhece (e sabe explicar). */
export const knownPermissions = (list: string[] | undefined): PluginPermission[] => (list ?? []).filter(isPluginPermission)

/** Completa a ficha de um servidor antigo (servidor próprio sem os plugins hospedados). */
export function readPlugin<T extends Plugin>(raw: Partial<T>): T {
  return {
    source: 'url',
    version: 0,
    live_version: 0,
    review_version: null,
    review_note: null,
    link_enabled: false,
    ...raw,
    permissions: knownPermissions(raw.permissions)
  } as T
}

function readServerPlugin(raw: Partial<ServerPlugin>): ServerPlugin {
  return { ...readPlugin<ServerPlugin>(raw), granted: knownPermissions(raw.granted) }
}

/** A vitrine: os aprovados. */
export async function fetchCatalog(): Promise<Plugin[]> {
  return (await request<Partial<Plugin>[]>('/plugins?hosted=1')).map((p) => readPlugin(p))
}

export async function fetchPlugin(pluginId: string): Promise<Plugin> {
  return readPlugin(await request<Partial<Plugin>>(`/plugins/${pluginId}`))
}

export async function fetchServerPlugins(serverId: string): Promise<ServerPlugin[]> {
  return (await request<Partial<ServerPlugin>[]>(`/servers/${serverId}/plugins?hosted=1`)).map(readServerPlugin)
}

/** Um servidor em que a pessoa pode instalar o plugin. */
export interface InstallTarget {
  id: string
  name: string
  icon_url: string | null
  installed: boolean
}

export function fetchInstallTargets(pluginId: string): Promise<InstallTarget[]> {
  return request<InstallTarget[]>(`/plugins/${pluginId}/servers`)
}

export async function installPlugin(serverId: string, pluginId: string): Promise<void> {
  await request<void>(`/servers/${serverId}/plugins/${pluginId}`, { method: 'PUT' })
}

export async function uninstallPlugin(serverId: string, pluginId: string): Promise<void> {
  await request<void>(`/servers/${serverId}/plugins/${pluginId}`, { method: 'DELETE' })
}

export async function setPluginEnabled(
  serverId: string,
  pluginId: string,
  enabled: boolean,
  permissions?: PluginPermission[]
): Promise<void> {
  await request<void>(`/servers/${serverId}/plugins/${pluginId}/me`, {
    method: 'PUT',
    body: JSON.stringify({ enabled, permissions })
  })
}
