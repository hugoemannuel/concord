// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/pluginFrame.ts): aqui há também o frame-src da página hospedeira.
import { API_BASE_URL } from '../../../shared/lib/config'
import type { Plugin } from '../api/plugins'

const EXTERNAL_SANDBOX = 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox'
/**
 * A moldura é uma página nossa (backend/internal/plugin/shell.go) e precisa da origem
 * dela para mostrar a do autor. A do autor fica no iframe de dentro, sem origem.
 */
const SHELL_SANDBOX = `${EXTERNAL_SANDBOX} allow-same-origin`

/** Caminho da API (/api/…) no servidor em uso. */
export const apiUrl = (path: string): string => API_BASE_URL + path.replace(/^\/api/, '')

export interface PluginFrameSpec {
  src: string
  sandbox: string
  /** A origem das mensagens dessa janela: "null" na página de fora, isolada direto. */
  origin: string
  /** Para onde esse iframe pode ir: só o nosso servidor ou, na página de fora, qualquer https. */
  frameSrc: string
}

/** O iframe do painel: a página guardada na Salinha (pela moldura) ou o endereço do autor. */
export function pluginFrame(p: Pick<Plugin, 'source' | 'panel_url'>): PluginFrameSpec {
  if (p.source !== 'hosted') return { src: p.panel_url, sandbox: EXTERNAL_SANDBOX, origin: 'null', frameSrc: 'https:' }
  const src = apiUrl(p.panel_url)
  const { origin } = new URL(src)
  return { src, sandbox: SHELL_SANDBOX, origin, frameSrc: origin }
}
