// De onde as páginas tiram o que não é escrito nelas: exemplos, permissões, escopos, o texto de plugins
// para a IA e os passos do MCP. É o mesmo código que o app e o servidor usam.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { ROOT } from '../run.mjs'
import { referenceHtml, referenceMarkdown } from './reference.mjs'

const FEATURES = 'frontend/src/renderer/src/features'
const MCP_URL = 'https://app-salinha.bhrx.com.br/mcp'

export const read = (file) => readFileSync(path.join(ROOT, file), 'utf8').replaceAll('\r\n', '\n')

export const readApi = () => JSON.parse(read('site/dev/openapi.json'))

/** Um módulo TypeScript do app, já executado (com o esbuild que o app usa para compilar). */
async function appModule(file) {
  const esbuild = createRequire(path.join(ROOT, 'frontend/package.json'))('esbuild')
  const built = await esbuild.build({
    entryPoints: [path.join(ROOT, FEATURES, file)], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'error', define: { 'import.meta.env': '{}' }
  })
  return import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`)
}

const LANGS = { mjs: 'js', py: 'python', yml: 'yaml' }

function example(file) {
  return `\`\`\`${LANGS[file.split('.').at(-1)]} ${file}\n${read(`site/dev/exemplos/${file}`).trimEnd()}\n\`\`\``
}

function permissions(catalog) {
  const go = read('backend/internal/permission/perms.go')
  const bits = Object.fromEntries([...go.matchAll(/^\t(\w+)\s+int64 = 1 << (\d+)/gm)].map((m) => [m[1], 2 ** Number(m[2])]))
  const names = Object.fromEntries([...go.matchAll(/^\t"([A-Z_]+)":\s+(\w+),/gm)].map((m) => [m[1], bits[m[2]]]))
  const rows = catalog.PERMISSION_GROUPS.flatMap((g) => g.permissions).map((p) => `| ${p.label} | \`${p.name}\` | ${names[p.name]} |`)
  return ['| No app | Na API | Número |', '|---|---|---|', ...rows].join('\n')
}

function scopes(api) {
  const text = /Escopos: (.*)\.$/.exec(api.components.securitySchemes.pessoa.description)[1]
  return text.split('; ').map((s) => s.replace(/^(\S+): (.*)$/, '- `$1`: $2')).join('\n')
}

/** Os passos de cada programa, como o app mostra. */
function mcpGuides({ setupGuides }) {
  return setupGuides(MCP_URL).map(({ label, steps }) => {
    const lines = steps.map((step, n) => {
      const code = step.code ? `\n   \`\`\`${step.code.startsWith('{') ? 'json' : 'sh'}\n${step.code.replace(/^/gm, '   ')}\n   \`\`\`` : ''
      return `${n + 1}. ${step.text}${step.link ? ` ${step.link}` : ''}${code}`
    })
    return `### ${label}\n\n${lines.join('\n')}`
  }).join('\n\n')
}

/** As regras que o app manda para a IA; o pedido da pessoa fica de fora, e os títulos descem um nível. */
function pluginText({ buildAiPrompt }) {
  const rules = buildAiPrompt('').split('\n\n## O que o plugin deve fazer')[0]
  // Aqui não é um pedido: o jeito de responder está em docs/dev/para-ia.md.
  const text = rules.replace(/Você vai escrever um plugin para a Salinha[^.]*\. | Responda só com o código[^\n]*/g, '')
  if (text.length === rules.length || /Responda só/.test(text)) throw new Error('o começo de plugins/lib/ai/prompt.ts mudou: ajuste pluginText')
  return text.replace(/^## /gm, '### ')
}

/** { nome: { md, html? } } de cada {{diretiva}}. */
export async function directives(api = readApi()) {
  const [prompt, guides, catalog] = await Promise.all(['plugins/lib/ai/prompt.ts', 'mcp/lib/setupGuides.ts', 'servers/lib/permissionCatalog.ts'].map(appModule))
  const text = (md) => ({ md })
  return {
    permissoes: text(permissions(catalog)),
    escopos: text(scopes(api)),
    'mcp-programas': text(mcpGuides(guides)),
    'plugin-ia': text(pluginText(prompt)),
    referencia: { md: referenceMarkdown(api), html: referenceHtml(api) },
    exemplo: (file) => text(example(file))
  }
}

const DIRECTIVE = /^\{\{([\w-]+)(?: ([\w.-]+))?\}\}$/

/** O texto em pedaços: o que é Markdown e o que tem HTML próprio. */
export function expand(source, known) {
  return source.split('\n').reduce((parts, line) => {
    const [, name, arg] = DIRECTIVE.exec(line) ?? []
    if (name && !known[name]) throw new Error(`diretiva desconhecida: ${line}`)
    const piece = !name ? { md: line } : typeof known[name] === 'function' ? known[name](arg) : known[name]
    const last = parts.at(-1)
    if (piece.html || last?.html || !last) return [...parts, { ...piece }]
    last.md += `\n${piece.md}`
    return parts
  }, [])
}
