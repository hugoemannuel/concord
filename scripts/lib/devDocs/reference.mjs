// A referência da API a partir do openapi.json: em texto curto, para IA e para o .md, e em HTML, com cada
// rota numa sanfona.
import { escapeHtml, inline, slugify } from './markdown.mjs'

const METHODS = ['get', 'post', 'put', 'patch', 'delete']

/** Um esquema JSON como se escreve em TypeScript, com a explicação de cada campo se `notes`. */
export function typeText(schema, notes = false) {
  if (schema.$ref) return schema.$ref.split('/').at(-1)
  if ('const' in schema) return JSON.stringify(schema.const)
  if (schema.anyOf) return schema.anyOf.map((s) => typeText(s, notes)).join(' | ')
  const nullable = Array.isArray(schema.type) && schema.type.includes('null')
  const text = schema.enum ? schema.enum.map((v) => JSON.stringify(v)).join(' | ') : plainType(schema, notes)
  return nullable ? `${text} | null` : text
}

function plainType(schema, notes) {
  if (schema.type === 'null') return 'null'
  const kinds = [schema.type ?? 'any'].flat().filter((k) => k !== 'null')
  if (kinds.includes('array')) {
    const item = typeText(schema.items, notes)
    return item.includes(' | ') ? `(${item})[]` : `${item}[]`
  }
  if (!kinds.includes('object')) return kinds.join(' | ')
  if (schema.properties) return `{ ${fieldList(schema, notes).join(', ')} }`
  return schema.additionalProperties ? `{ [chave]: ${typeText(schema.additionalProperties, notes)} }` : 'object'
}

const limits = (s) => {
  const range = [s.minimum !== undefined && `de ${s.minimum}`, s.maximum !== undefined && `até ${s.maximum}`].filter(Boolean).join(' ')
  return [s.maxLength && `até ${s.maxLength} letras`, s.maxItems && `até ${s.maxItems}`, range].filter(Boolean).join('; ')
}

function fieldList(schema, notes) {
  const required = new Set(schema.required)
  return Object.entries(schema.properties).map(([name, s]) => {
    const about = notes ? [limits(s), s.description].filter(Boolean).join('. ') : ''
    return `${name}${required.has(name) ? '' : '?'}: ${typeText(s, notes)}${about ? ` /* ${about} */` : ''}`
  })
}

/** Quem chama a rota: "bot", "pessoa (escopos)" ou "sem login". */
export function whoCalls(security) {
  if (!security.length) return 'sem login'
  return security.map((s) => (s.pessoa ? `pessoa (${s.pessoa.join(', ')})` : 'bot')).join(' ou ')
}

/** As rotas, por área, na ordem do arquivo. */
export function areas(api) {
  const byTag = new Map()
  for (const [path, item] of Object.entries(api.paths)) {
    for (const method of METHODS.filter((m) => item[m])) {
      const operation = item[method]
      const tag = operation.tags[0]
      byTag.set(tag, [...(byTag.get(tag) ?? []), { method: method.toUpperCase(), path, ...operation }])
    }
  }
  const order = ['Mensagens', 'Conversas diretas', 'Comandos e botões', 'Bots', 'Webhooks', 'Plugins', 'Servidores', 'Canais', 'Cargos', 'Membros']
  const rank = (tag) => (order.includes(tag) ? order.indexOf(tag) : order.length)
  return [...byTag].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, 'pt-BR'))
}

const queryOf = (route) => (route.parameters ?? []).filter((p) => p.in === 'query')
const bodyOf = (route) => Object.entries(route.requestBody?.content ?? {})[0]
const queryText = (p) => `${p.name}${p.required ? '' : '?'}: ${typeText(p.schema)}${p.schema.description ? ` /* ${p.schema.description} */` : ''}`

function answerOf(route) {
  const [status, answer] = Object.entries(route.responses).find(([s]) => s !== 'default')
  const schema = answer.content?.['application/json'].schema
  return { status, type: schema ? typeText(schema) : '' }
}

/** Uma rota em poucas linhas. */
function routeText(route) {
  const body = bodyOf(route)
  const { status, type } = answerOf(route)
  return [
    `- \`${route.method} ${route.path}\` (${whoCalls(route.security)}): ${route.summary}.${route.description ? ` ${route.description.replace(/^Sem login\. ?/, '')}` : ''}`,
    queryOf(route).length && `  - busca: \`{ ${queryOf(route).map(queryText).join(', ')} }\``,
    body && `  - ${body[0] === 'application/json' ? 'corpo' : 'formulário (multipart)'}: \`${typeText(body[1].schema, true)}\``,
    `  - devolve ${status}${type && `: \`${type}\``}`
  ].filter(Boolean).join('\n')
}

/** Os formatos com nome que as rotas mostradas usam, e os que eles usam. */
function reachable(api, routes) {
  const seen = new Set()
  const visit = (value) => {
    for (const [, name] of JSON.stringify(value).matchAll(/#\/components\/schemas\/(\w+)/g)) {
      if (seen.has(name)) continue
      seen.add(name)
      visit(api.components.schemas[name])
    }
  }
  visit(routes)
  return [...seen].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

/** A referência inteira em texto. */
export const referenceMarkdown = (api) => detailed(api, areas(api))

// O que quase todo bot usa vai com os campos; do resto, só o que cada rota faz.
const CORE = ['Mensagens', 'Comandos e botões', 'Bots', 'Webhooks', 'Cargos', 'Membros']

/** Para o llms-full.txt: só o que um bot (ou quem tem o endereço) chama. */
export function referenceForAi(api) {
  const forBots = (route) => !route.security.length || route.security.some((s) => s.bot)
  const groups = areas(api).map(([tag, list]) => [tag, list.filter(forBots)]).filter(([, list]) => list.length)
  const short = groups.filter(([tag]) => !CORE.includes(tag)).flatMap(([, list]) => list).map((r) => `- \`${r.method} ${r.path}\`: ${r.summary}`)
  return `${detailed(api, groups.filter(([tag]) => CORE.includes(tag)))}\n\n### Outras rotas de bot\n\nOs campos de cada uma estão em /dev/api.md. As de conversa direta são iguais às de canal.\n\n${short.join('\n')}`
}

function detailed(api, groups) {
  const routes = groups.map(([tag, list]) => `### ${tag}\n\n${list.map(routeText).join('\n')}`).join('\n\n')
  const names = reachable(api, [groups, { $ref: '#/components/schemas/Eventos' }])
  return `${routes}\n\n### Formatos\n\n${names.map((name) => `- \`${name}\`: \`${typeText(api.components.schemas[name], true)}\``).join('\n')}`
}
const row = (label, code) => `<div class="campo"><dt>${label}</dt><dd><code>${escapeHtml(code)}</code></dd></div>`

/** O id da rota na página; {token} e token não podem dar no mesmo. */
const routeId = (route) => slugify(`${route.method} ${route.path.replace(/\{(\w+)\}/g, 'x-$1')}`)

function routeHtml(route) {
  const body = bodyOf(route)
  const { status, type } = answerOf(route)
  const rows = [
    row('Quem', whoCalls(route.security)),
    queryOf(route).length && row('Busca', queryOf(route).map(queryText).join('\n')),
    body && row(body[0] === 'application/json' ? 'Corpo' : 'Formulário', lines(body[1].schema)),
    row('Devolve', `${status}${type && ` ${type}`}`)
  ].filter(Boolean).join('')
  return `<details class="rota" id="${routeId(route)}"><summary><span class="metodo ${route.method.toLowerCase()}">${route.method}</span> <code>${escapeHtml(route.path)}</code> <span class="resumo">${inline(route.summary)}</span></summary>${route.description ? `<p>${inline(route.description)}</p>` : ''}<dl>${rows}</dl></details>`
}

/** Um campo por linha, para ler na tela. */
const lines = (schema) => (schema.properties ? fieldList(schema, true).join('\n') : typeText(schema, true))

export function referenceHtml(api) {
  const routes = areas(api).map(([tag, list]) => `<h3 id="${slugify(tag)}"><a class="ancora" href="#${slugify(tag)}">${tag}</a></h3>${list.map(routeHtml).join('')}`).join('\n')
  const schemas = Object.entries(api.components.schemas).map(([name, schema]) =>
    `<details class="rota" id="formato-${slugify(name)}"><summary><code>${name}</code></summary><dl>${row('Campos', lines(schema))}</dl></details>`).join('')
  return `${routes}\n<h3 id="formatos"><a class="ancora" href="#formatos">Formatos</a></h3>${schemas}`
}
