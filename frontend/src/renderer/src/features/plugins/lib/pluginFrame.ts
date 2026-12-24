import { API_BASE_URL } from '../../../shared/lib/config'
import type { Plugin } from '../api/plugins'
import type { PluginPermission } from './permissions'

const POPUPS = 'allow-popups allow-popups-to-escape-sandbox'
const EXTERNAL_SANDBOX = `allow-scripts allow-forms ${POPUPS}`

/** Caminho da API (/api/…) no servidor em uso: relativo na web, completo no desktop. */
export const apiUrl = (path: string): string => API_BASE_URL + path.replace(/^\/api/, '')

export interface PluginFrameSpec {
  src: string
  /** Nunca allow-same-origin: a página tem de ficar com origem opaca. */
  sandbox: string
}

/** O iframe da página guardada na Salinha. Janela nova, só com a permissão de internet. */
export function hostedFrame(path: string, permissions: PluginPermission[]): PluginFrameSpec {
  const sandbox = permissions.includes('internet') ? EXTERNAL_SANDBOX : 'allow-scripts allow-forms'
  return { src: apiUrl(path), sandbox }
}

/** O iframe do painel: a página guardada na Salinha ou o endereço do autor. */
export function pluginFrame(p: Pick<Plugin, 'source' | 'panel_url' | 'permissions'>): PluginFrameSpec {
  if (p.source === 'hosted') return hostedFrame(p.panel_url, p.permissions)
  return { src: p.panel_url, sandbox: EXTERNAL_SANDBOX }
}
