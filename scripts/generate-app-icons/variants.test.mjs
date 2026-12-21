import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { BASE, VARIANTS, variantSvg } from './variants.mjs'

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend')
const base = readFileSync(path.join(FRONTEND, 'build/icon.svg'), 'utf8')

test('a padrão é o ícone de hoje, sem mudança', () => {
  assert.equal(variantSvg(base, VARIANTS.padrao), base)
})

test('de 8 a 12 variações, cada uma com todas as cores e um SVG diferente', () => {
  const ids = Object.keys(VARIANTS).filter((id) => id !== 'padrao')
  assert.ok(ids.length >= 8 && ids.length <= 12, `${ids.length} variações`)
  const svgs = new Set(ids.map((id) => variantSvg(base, VARIANTS[id])))
  assert.equal(svgs.size, ids.length)
  for (const id of ids) assert.deepEqual(Object.keys(VARIANTS[id].colors), Object.keys(BASE), id)
})

test('cor nova no icon.svg sem papel definido avisa em vez de passar batida', () => {
  assert.throws(() => variantSvg(base.replace('#4b22c9', '#123456'), VARIANTS.noite), /#123456/)
})

test('os arquivos versionados são os que o script gera', () => {
  for (const [id, variant] of Object.entries(VARIANTS)) {
    const svg = path.join(FRONTEND, `src/renderer/src/assets/app-icons/${id}.svg`)
    assert.equal(readFileSync(svg, 'utf8'), variantSvg(base, variant), `${id}: rode generate.mjs`)
    assert.ok(existsSync(svg.replace('.svg', '-32.png')), `${id}-32.png`)
  }
})
