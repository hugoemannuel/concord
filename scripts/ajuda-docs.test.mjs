// A Central de Ajuda (/ajuda): gerador, estrutura, links internos, busca e sincronismo com site/ajuda.
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { stale } from './ajuda-docs.mjs'
import { CATEGORIES, categoryUrl, SITE } from './lib/ajudaDocs/catalog.mjs'
import { outputs } from './lib/ajudaDocs/outputs.mjs'
import { ROOT } from './lib/run.mjs'
import { search, snippet } from '../site/ajuda/ajuda.js'

const generated = outputs()

test('outputs gera home, 4 categorias, 24 artigos e busca.json', () => {
  assert.ok(generated['index.html'], 'falta index.html')
  assert.equal(CATEGORIES.length, 4)
  let articleCount = 0
  for (const cat of CATEGORIES) {
    assert.ok(generated[`${cat.id}/index.html`], `falta categoria ${cat.id}`)
    for (const art of cat.articles) {
      articleCount++
      assert.ok(generated[`${cat.id}/${art.slug}/index.html`], `falta artigo ${cat.id}/${art.slug}`)
    }
  }
  assert.equal(articleCount, 24)
  const index = JSON.parse(generated['busca.json'])
  assert.ok(Array.isArray(index) && index.length >= 24)
  for (const item of index) {
    assert.equal(typeof item.title, 'string')
    assert.equal(typeof item.category, 'string')
    assert.equal(typeof item.url, 'string')
    assert.equal(typeof item.text, 'string')
    assert.ok(item.url.startsWith('/ajuda/'), `url inválida: ${item.url}`)
  }
})

test('todo artigo em docs/ajuda está no catálogo', () => {
  for (const cat of CATEGORIES) {
    const dir = path.join(ROOT, 'docs/ajuda', cat.id)
    const files = readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, ''))
    assert.deepEqual(cat.articles.map((a) => a.slug).sort(), files.sort(), `divergência em docs/ajuda/${cat.id}`)
  }
})

test('todo link interno de /ajuda leva a uma página, ativo ou seção existente', () => {
  const htmlPages = Object.entries(generated).filter(([file]) => file.endsWith('.html'))
  for (const [file, html] of htmlPages) {
    const pagePath = file === 'index.html' ? '/ajuda/' : `/ajuda/${file.replace(/index\.html$/, '')}`
    for (const [, href] of html.matchAll(/href="((?:\/ajuda|#)[^"]*)"/g)) {
      const { pathname, hash } = new URL(href, SITE + pagePath)
      const rel = pathname.replace(/^\/ajuda\//, '')
      const targetKey = pathname.endsWith('/') ? `${rel}index.html` : rel
      const targetHtml = generated[targetKey]
      const onDisk = existsSync(path.join(ROOT, 'site', pathname))
      assert.ok(targetHtml || onDisk, `${file}: ${href} não existe`)
      if (hash) {
        assert.ok(targetHtml && targetHtml.includes(`id="${hash.slice(1)}"`), `${file}: ${href} sem destino`)
      }
    }
  }
})

test('cada id aparece uma vez por página', () => {
  for (const [file, html] of Object.entries(generated)) {
    if (!file.endsWith('.html')) continue
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
    assert.deepEqual(ids.filter((id, n) => ids.indexOf(id) !== n), [], file)
  }
})

test('links das categorias e artigos usam o prefixo /ajuda/', () => {
  for (const cat of CATEGORIES) {
    assert.ok(generated['index.html'].includes(`href="${categoryUrl(cat.id)}"`), `home sem link para ${cat.id}`)
  }
})

test('busca: sem acento, todas as palavras e trecho contextual', () => {
  const index = JSON.parse(generated['busca.json'])
  assert.ok(search(index, 'primeiros passos').length > 0)
  assert.ok(search(index, 'permissoes').length > 0)
  assert.deepEqual(search(index, 'xilofone quântico'), [])
  assert.deepEqual(search(index, '   '), [])
  assert.match(snippet('Um texto comprido antes de chegar na palavra que interessa aqui', 'palavra'), /^….*palavra/)
})

test('toda imagem de /ajuda aponta para um arquivo existente', () => {
  const htmlPages = Object.entries(generated).filter(([file]) => file.endsWith('.html'))
  for (const [file, html] of htmlPages) {
    for (const [, src] of html.matchAll(/<img[^>]+src="([^"]+)"/g)) {
      if (!src.startsWith('/ajuda/')) continue
      assert.ok(existsSync(path.join(ROOT, 'site', src)), `${file}: imagem ${src} não existe`)
    }
  }
})

test('site/ajuda está em dia com docs/ajuda', () => {
  assert.deepEqual(stale().map(([file]) => file), [], 'rode node scripts/ajuda-docs.mjs')
})
