import { API_BASE_URL } from '../../../shared/lib/config'
import type { Plugin } from '../api/plugins'

const EXTERNAL_SANDBOX = 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox'
/**
 * A moldura é uma página nossa (backend/internal/plugin/shell.go) e precisa da origem
 * dela para mostrar a do autor. A do autor fica no iframe de dentro, sem origem.
 */
const SHELL_SANDBOX = `${EXTERNAL_SANDBOX} allow-same-origin`

/** Caminho da API (/api/…) no servidor em uso: relativo na web, completo no desktop. */
export const apiUrl = (path: string): string => API_BASE_URL + path.replace(/^\/api/, '')

export interface PluginFrameSpec {
  src: string
  sandbox: string
  /** A origem das mensagens dessa janela: "null" na página de fora, isolada direto. */
  origin: string
}

/** A página guardada na Salinha, pela moldura. */
export function hostedFrame(path: string): PluginFrameSpec {
  const src = apiUrl(path)
  return { src, sandbox: SHELL_SANDBOX, origin: new URL(src, globalThis.location?.href).origin }
}

/** O iframe do painel: a página guardada na Salinha ou o endereço do autor. */
export function pluginFrame(p: Pick<Plugin, 'source' | 'panel_url'>): PluginFrameSpec {
  if (p.source === 'hosted') return hostedFrame(p.panel_url)
  return { src: p.panel_url, sandbox: EXTERNAL_SANDBOX, origin: 'null' }
}
