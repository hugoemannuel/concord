// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/openPlugin.ts): aqui o plugin abre em tela cheia.
import type { ServerPlugin } from '../api/plugins'
import type { PluginPlace } from './channelFeed'

export interface OpenPlugin {
  place: PluginPlace
  pluginId: string
}

/** O plugin aberto só vale enquanto continua instalado e ligado. */
export function findOpenPlugin(open: OpenPlugin | null, byServer: Record<string, ServerPlugin[]>): ServerPlugin | undefined {
  if (!open) return undefined
  return byServer[open.place.serverId]?.find((p) => p.enabled && p.id === open.pluginId)
}
