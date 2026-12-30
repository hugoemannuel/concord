// As páginas de /dev: em dia com a fonte, com links que existem e código que ao menos é código.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { stale } from './dev-docs.mjs'
import { headings, slugify } from './lib/devDocs/markdown.mjs'
import { PAGES, pageUrl, SITE } from './lib/devDocs/pages.mjs'
import { typeText } from './lib/devDocs/reference.mjs'
import { expand, readApi } from './lib/devDocs/sources.mjs'
import { ROOT } from './lib/run.mjs'
import { forAi, search, snippet } from '../site/dev/dev.js'

const DEV = path.join(ROOT, 'site/dev')
const read = (file) => readFileSync(path.join(DEV, file), 'utf8')
// Sem o CR do checkout no Windows: ele não vai para o site e estouraria a conta de letras.
const full = read('llms-full.txt').replaceAll('\r\n', '\n')

test('site/dev está em dia com docs/dev e com o código', { skip: !existsSync(path.join(ROOT, 'frontend/node_modules/esbuild')) && 'rode yarn em frontend/' }, async () => {
  assert.deepEqual((await stale()).map(([file]) => file), [], 'rode node scripts/dev-docs.mjs')
})

test('toda página de docs/dev está no menu', () => {
  const sources = readdirSync(path.join(ROOT, 'docs/dev')).filter((f) => f.endsWith('.md') && f !== 'para-ia.md')
  assert.deepEqual(PAGES.map((p) => p.source).sort(), sources.sort())
})

test('todo link interno leva a uma página, a um arquivo e a um título que existem', () => {
  for (const page of PAGES) {
    const html = read(path.join(page.slug, 'index.html'))
    for (const [, href] of html.matchAll(/href="((?:\/dev|#)[^"]*)"/g)) {
      const { pathname, hash } = new URL(href, SITE + pageUrl(page.slug))
      const file = path.join(ROOT, 'site', pathname, pathname.endsWith('/') ? 'index.html' : '')
      assert.ok(existsSync(file), `${page.source}: ${href} não existe`)
      if (hash) assert.ok(readFileSync(file, 'utf8').includes(`id="${hash.slice(1)}"`), `${page.source}: ${href} sem destino`)
    }
  }
})

test('cada id aparece uma vez por página', () => {
  for (const page of PAGES) {
    const ids = [...read(path.join(page.slug, 'index.html')).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
    assert.deepEqual(ids.filter((id, n) => ids.indexOf(id) !== n), [], page.source)
  }
})

/** Os blocos de código de um texto: [linguagem, código]. */
const blocks = (md) => [...md.matchAll(/^ *```(\w+)[^\n]*\n([\s\S]*?)^ *```$/gm)].map((m) => [m[1], m[2]])

test('todo bloco json é JSON e todo js é JavaScript', () => {
  for (const [lang, code] of blocks(full)) {
    if (lang === 'json') assert.doesNotThrow(() => JSON.parse(code), code)
    if (lang !== 'js') continue
    const checked = spawnSync('node', ['--input-type=module', '--check'], { input: code, encoding: 'utf8' })
    assert.equal(checked.status, 0, `${code}\n${checked.stderr}`)
  }
})

test('o arquivo da IA é autossuficiente', () => {
  const api = readApi()
  for (const event of Object.keys(api.components.schemas.Eventos.properties)) assert.ok(read('bots.md').includes(`\`${event}\``), `bots.md não fala de ${event}`)
  for (const word of ['member_join', 'random_reply', '{contador:NOME}', 'interaction.create', 'salinha.armazenamento.mudar', '/github', 'i.can(', 'SALINHA_TOKEN', 'export class Bot']) {
    assert.ok(full.includes(word), `falta ${word}`)
  }
  const permissions = Object.keys(JSON.parse(JSON.stringify((full.match(/\| `([A-Z_]+)` \|/g) ?? []))))
  assert.equal(permissions.length, 34)
  assert.ok(full.length < 135_000, `${full.length} letras: enxugue`)
  assert.doesNotMatch(full, /\]\(\/|^\{\{|^:::/m, 'sobrou link relativo ou diretiva')
  assert.doesNotMatch(full, /\bs[bpo]_[A-Za-z0-9]{12,}/, 'parece um token de verdade')
})

test('títulos das seções citadas nos textos continuam iguais', () => {
  const ids = headings(read('bots.md')).map((h) => h.id)
  assert.ok(ids.includes(slugify('Cartões (embeds)')))
})

test('esquema em texto curto', () => {
  assert.equal(typeText({ type: 'object', required: ['a'], properties: { a: { type: 'string', maxLength: 5 }, b: { type: ['integer', 'null'] }, c: { type: 'array', items: { enum: ['x', 'y'] } } } }), '{ a: string, b?: integer | null, c?: ("x" | "y")[] }')
  assert.equal(typeText({ anyOf: [{ $ref: '#/x/Y' }, { type: 'null' }] }), 'Y | null')
})

test('diretiva: junta o texto e separa o que tem HTML próprio', () => {
  const known = { a: { md: 'A' }, b: { md: 'B', html: '<b>' }, c: (arg) => ({ md: arg }) }
  assert.deepEqual(expand('um\n{{a}}\n{{b}}\n{{c x.mjs}}', known), [{ md: 'um\nA' }, { md: 'B', html: '<b>' }, { md: 'x.mjs' }])
  assert.throws(() => expand('{{nada}}', known), /desconhecida/)
})

test('busca: sem acento, todas as palavras, título na frente', () => {
  const index = JSON.parse(read('busca.json'))
  assert.equal(search(index, 'botoes listas')[0].t, 'Botões e listas')
  assert.equal(search(index, 'botao')[0].p, 'Comandos e botões')
  assert.equal(search(index, 'GitHub')[0].u, '/dev/webhooks/#github')
  assert.deepEqual(search(index, 'xilofone quântico'), [])
  assert.deepEqual(search(index, '  '), [])
  assert.match(snippet('Um texto comprido antes de chegar na palavra que interessa aqui', 'palavra'), /^….*palavra/)
})

test('copiar para a IA diz de onde veio e onde está o resto', () => {
  assert.match(forAi('# Oi', `${SITE}/dev/bots/`), /salinha\.bhrx\.com\.br\/dev\/llms-full\.txt\.\n\n# Oi$/)
})

test('os endereços que o app usa existem', () => {
  const links = readFileSync(path.join(ROOT, 'frontend/src/renderer/src/features/bots/lib/devLinks.ts'), 'utf8')
  const files = [...links.matchAll(/`\$\{DEV_DOCS_URL\}\/([^`]+)`/g)].map((m) => m[1])
  assert.ok(files.includes('llms-full.txt') && files.includes('salinha.js'))
  const pages = [.../DevPage = ([^\n]+)/.exec(links)[1].matchAll(/'([\w-]+)'/g)].map((m) => m[1])
  assert.ok(pages.length)
  for (const file of [...files.filter((f) => !f.includes('$')), ...pages]) assert.ok(existsSync(path.join(DEV, file)), file)
})
