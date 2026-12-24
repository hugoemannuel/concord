// O que veio da IA (ou de um modelo) → a ficha e o HTML do plugin.
import { PLUGIN_ICONS, type PluginIconName } from '../../api/plugins'
import { PLUGIN_PERMISSIONS, isPluginPermission, type PluginPermission } from '../permissions'

export interface PluginSourceCode {
  html: string
  name: string
  description: string
  icon: PluginIconName
  permissions: PluginPermission[]
}

const FENCE = /```[a-z]*[ \t]*\r?\n([\s\S]*?)(?:```|$)/gi
const MANIFEST = /<!--\s*salinha-plugin\s*(\{[\s\S]*?\})\s*-->/i
const SDK_TAG = /<script[^>]*\/dev\/salinha-plugin\.js[^>]*>\s*<\/script>/gi

/** Como cada permissão aparece no código. A ficha errada da IA não deixa o plugin sem funcionar. */
const USES: Record<PluginPermission, RegExp> = {
  contexto: /\bsalinha\s*\.\s*contexto\b/,
  'mensagens.ler': /\bmensagens\s*\.\s*aoReceber\b/,
  'mensagens.enviar': /\bmensagens\s*\.\s*enviar\b/,
  armazenamento: /\bsalinha\s*\.\s*armazenamento\b/,
  avisos: /\bsalinha\s*\.\s*aviso\b/,
  internet:
    /\bfetch\s*\(|\bXMLHttpRequest\b|\bnew\s+(?:WebSocket|EventSource)\b|\b(?:src|href)\s*=\s*["']?https?:|url\(\s*["']?https?:|@import\s|\bimport\s*(?:\(|[^;]*?from)\s*["']https?:/
}

/** As permissões que o código usa, na ordem da ficha. */
export function detectPermissions(html: string): PluginPermission[] {
  const code = html.replace(SDK_TAG, '')
  return PLUGIN_PERMISSIONS.filter((p) => USES[p].test(code))
}

/** O maior bloco de código da resposta; sem bloco, do primeiro "<" em diante. */
function codeOf(answer: string): string {
  const blocks = [...answer.matchAll(FENCE)].map((m) => m[1]).filter((b) => b.includes('<'))
  if (blocks.length > 0) return blocks.reduce((a, b) => (b.length > a.length ? b : a)).trim()
  const start = answer.indexOf('<')
  return start === -1 ? '' : answer.slice(start).trim()
}

function readManifest(html: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(MANIFEST.exec(html)?.[1] ?? '{}')
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? [...value.trim()].slice(0, max).join('') : ''

const iconOf = (value: unknown): PluginIconName =>
  PLUGIN_ICONS.find((i) => i === value) ?? 'quebra-cabeca'

function permissionsOf(value: unknown, html: string): PluginPermission[] {
  const declared = Array.isArray(value) ? value.filter((p) => typeof p === 'string' && isPluginPermission(p)) : []
  const used = detectPermissions(html)
  return PLUGIN_PERMISSIONS.filter((p) => declared.includes(p) || used.includes(p))
}

/** Lê a resposta colada. Sem nenhum HTML dentro, null. */
export function parsePluginSource(answer: string): PluginSourceCode | null {
  const code = codeOf(answer)
  if (!/<[a-z!]/i.test(code)) return null
  const manifest = readManifest(code)
  const html = code.replace(MANIFEST, '').trim()
  if (!html) return null
  const title = /<title>([^<]*)<\/title>/i.exec(html)?.[1]
  return {
    html,
    name: text(manifest.nome ?? title, 40),
    description: text(manifest.descricao, 120),
    icon: iconOf(manifest.icone),
    permissions: permissionsOf(manifest.permissoes, html)
  }
}

const TRAPS: { uses: RegExp; note: string }[] = [
  {
    uses: /\b(?:localStorage|sessionStorage|indexedDB)\b|document\s*\.\s*cookie/,
    note: 'O código guarda dados no navegador, e isso não funciona num plugin. Peça para a IA usar salinha.armazenamento.'
  },
  {
    uses: /(?:^|[^.\w])(?:window\s*\.\s*)?(?:alert|confirm|prompt)\s*\(/m,
    note: 'O código abre janelas do navegador (alert, confirm ou prompt), que não aparecem num plugin.'
  }
]

/** Avisos sobre o que não vai funcionar, para a pessoa pedir o conserto. */
export function sourceNotes(html: string): string[] {
  return TRAPS.filter((t) => t.uses.test(html)).map((t) => t.note)
}
