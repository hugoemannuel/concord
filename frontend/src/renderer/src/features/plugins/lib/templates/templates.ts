import enquete from './enquete.html?raw'
import cronometro from './cronometro.html?raw'
import sorteio from './sorteio.html?raw'
import { parsePluginSource, type PluginSourceCode } from '../ai/source'

export interface PluginTemplate extends PluginSourceCode {
  id: string
}

/** Modelos prontos: páginas no mesmo formato que a IA devolve. */
export const PLUGIN_TEMPLATES: PluginTemplate[] = Object.entries({ enquete, cronometro, sorteio }).flatMap(
  ([id, raw]) => {
    const source = parsePluginSource(raw)
    return source ? [{ id, ...source }] : []
  }
)
