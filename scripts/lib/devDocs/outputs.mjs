// Tudo que scripts/dev-docs.mjs grava em site/dev, como { arquivo: conteúdo }.
import { headings, plainText, toHtml } from './markdown.mjs'
import { markdownUrl, PAGES, pageUrl, SITE } from './pages.mjs'
import { referenceForAi } from './reference.mjs'
import { directives, expand, read, readApi } from './sources.mjs'
import { renderPage } from './template.mjs'

const RULES_SCHEMA = '../bots-semcodigo/backend/internal/botrules/regras.schema.json'

/** Endereço completo: quem lê o texto fora do site também chega. */
const absolute = (md) => md.replace(/\]\((\/[^)]*)\)/g, `](${SITE}$1)`).replace(/\]\((#[^)]*)\)/g, `](${SITE}/dev/$1)`)

const lower = (md) => md.split(/(^```[\s\S]*?^```$)/m).map((part) => (part.startsWith('```') ? part : part.replace(/^(#{1,4}) /gm, '#$1 '))).join('')

function load(page, known) {
  const parts = expand(read(`docs/dev/${page.source}`), known)
  const md = parts.map((p) => p.md).join('\n')
  const html = parts.map((p) => p.html ?? toHtml(p.md)).join('\n')
  return { page, md: absolute(md.replace(/^:::.*\n?/gm, '')), html: renderPage(page, md, html), index: searchIndex(page, md) }
}

/** Um item por seção: o título e o começo do texto, para a busca. */
function searchIndex(page, md) {
  const text = md.replace(/^```.*$/gm, '')
  const [intro, ...sections] = text.split(/^(?=## )/m)
  const piece = (body, title, id) => ({ p: page.menu, t: title, u: pageUrl(page.slug) + (id ? `#${id}` : ''), x: plainText(body).replace(/^#+ .*$/m, '').replace(/[|#>\-:]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1500) })
  return [piece(intro, page.menu), ...sections.map((s) => {
    const [head] = headings(s)
    return piece(s, head.text, head.id)
  })]
}

function shortIndex(loaded) {
  const lines = loaded.map(({ page }) => `- [${page.menu}](${SITE}${markdownUrl(page.slug)}): ${page.about}`)
  return `# Salinha

> A Salinha é um app de conversa em português, parecido com o Discord. Dá para criar bots (com e sem código), webhooks e plugins, e ligar a conta a uma IA pelo MCP.

Para fazer qualquer coisa de uma vez, leia só este: [llms-full.txt](${SITE}/dev/llms-full.txt), com instruções para a IA, todos os formatos, o SDK e exemplos que funcionam.

## Páginas

${lines.join('\n')}

## Arquivos

- [salinha.js](${SITE}/dev/salinha.js): o SDK do bot, em um arquivo, para Node 22 ou mais novo
- [salinha.d.ts](${SITE}/dev/salinha.d.ts): os tipos do SDK
- [salinha-plugin.js](${SITE}/dev/salinha-plugin.js): o SDK dos plugins em página própria (na página guardada na Salinha ele já vem)
- [regras.schema.json](${SITE}/dev/regras.schema.json): o formato das regras do bot sem código
- [openapi.json](${SITE}/dev/openapi.json): todas as rotas da API
`
}

/** Um arquivo só, na ordem em que uma IA precisa; da referência, só o que um bot chama. */
function fullText(known, loaded, api) {
  const forAi = { ...known, referencia: { md: `Aqui estão as rotas que um bot (ou quem tem o endereço) chama. As que só servem a token pessoal e de OAuth estão em ${SITE}/dev/api.md.\n\n${referenceForAi(api)}` } }
  const head = expand(read('docs/dev/para-ia.md'), forAi).map((p) => p.md).join('\n')
  const order = ['', 'sem-codigo', 'bots', 'comandos', 'exemplos', 'webhooks', 'plugins', 'mcp', 'api']
  const pages = order.map((slug) => (slug === 'api'
    ? absolute(expand(read('docs/dev/api.md'), forAi).map((p) => p.md).join('\n'))
    : loaded.find(({ page }) => page.slug === slug).md))
  const types = `# Tipos do SDK (salinha.d.ts)\n\n\`\`\`ts\n${read('site/dev/salinha.d.ts').trimEnd()}\n\`\`\``
  return `${[absolute(head), ...[...pages.slice(0, 4), types, ...pages.slice(4)].map(lower)].map((s) => s.trim()).join('\n\n')}\n`
}

export async function outputs() {
  const api = readApi()
  const known = await directives(api)
  const loaded = PAGES.map((page) => load(page, known))
  return {
    ...Object.fromEntries(loaded.flatMap(({ page, md, html }) => [
      [page.slug ? `${page.slug}/index.html` : 'index.html', html],
      [markdownUrl(page.slug).slice('/dev/'.length), `${md.trimEnd()}\n`]
    ])),
    'busca.json': `${JSON.stringify(loaded.flatMap((l) => l.index))}\n`,
    'llms.txt': shortIndex(loaded),
    'llms-full.txt': fullText(known, loaded, api),
    'regras.schema.json': read(RULES_SCHEMA)
  }
}
