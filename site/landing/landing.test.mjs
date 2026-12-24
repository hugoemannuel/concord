import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { callPill, wrapWords } from './lib.js'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const html = read('../index.html')
const icons = read('./icons.svg')

test('mantém as âncoras que o app e outros sites usam', () => {
  // O app manda para salinha.bhrx.com.br/#sandbox quando o sandbox do Linux está desligado.
  for (const id of ['sandbox', 'linux', 'downloads', 'instalar']) {
    assert.match(html, new RegExp(`id="${id}"`), `falta id="${id}"`)
  }
})

test('todo link interno aponta para um id que existe', () => {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))
  for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(ids.has(target), `href="#${target}" sem destino`)
  }
})

test('cada grupo de download tem o seu "Outras opções" logo depois da fileira', () => {
  // detect-os (script inline) acha o botão por group.closest('.cta').nextElementSibling.
  const groups = html.split('<div class="dl-group" data-dl-group>').slice(1)
  assert.ok(groups.length >= 2)
  for (const chunk of groups) {
    const ownPart = chunk.split('data-download="linux"')[1] ?? ''
    assert.match(ownPart.slice(0, 900), /<\/div>\s*<div class="dl-more-row"><button type="button" class="dl-more" data-dl-more/)
  }
})

test('o menu e o rodapé levam à documentação de desenvolvedores', () => {
  assert.equal([...html.matchAll(/href="dev\/"/g)].length, 2)
  assert.ok(existsSync(new URL('../dev/index.html', import.meta.url)))
})

test('links legais, app no navegador e arquivos da página existem', () => {
  assert.match(html, /href="privacidade.html"/)
  assert.match(html, /href="termos.html"/)
  assert.match(html, /href="https:\/\/app-salinha.bhrx.com.br"/)
  for (const [, src] of html.matchAll(/(?:src|href)="(landing\/[^"#]+)"/g)) {
    assert.ok(existsSync(new URL(`../${src}`, import.meta.url)), `${src} não existe`)
  }
})

test('todo ícone usado existe no sprite', () => {
  const symbols = new Set([...icons.matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]))
  const used = [...html.matchAll(/href="landing\/icons.svg#([^"]+)"/g)].map((m) => m[1])
  const scripts = read('./scenes.js') + read('./hero.js')
  used.push(...[...scripts.matchAll(/icons.svg#([\w-]+)/g)].map((m) => m[1]))
  assert.ok(used.length > 10)
  for (const id of used) assert.ok(symbols.has(id), `ícone ${id} não existe`)
})

test('não sobra texto de rascunho na página publicada', () => {
  assert.doesNotMatch(html, /Valores de exemplo|Proposta de redesenho|R\$ 186/)
})

test('callPill mostra pessoas e tempo da call', () => {
  assert.equal(callPill(0, 0), '0 · 00:00')
  assert.equal(callPill(4, 761), '4 · 12:41')
  assert.equal(callPill(2, 3600), '2 · 60:00')
})

test('wrapWords embrulha cada palavra e continua a contagem', () => {
  const { html: out, next } = wrapWords('Um canto  aceso', 3)
  assert.equal(out, '<span class="w" style="--i:3"><span>Um</span></span> <span class="w" style="--i:4"><span>canto</span></span>  <span class="w" style="--i:5"><span>aceso</span></span>')
  assert.equal(next, 6)
  assert.deepEqual(wrapWords('   ', 0), { html: '   ', next: 0 })
})
