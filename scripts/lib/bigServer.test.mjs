import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULTS, formatComparison, formatRun, latency, medianRun, nameEffectFor, parseOptions, photoFor, seedSQL } from './bigServer.mjs'

test('parseOptions: número vira número e o resto fica no padrão', () => {
  const o = parseOptions(['--members', '2000', '--label', 'antes'])
  assert.equal(o.members, 2000)
  assert.equal(o.label, 'antes')
  assert.equal(o.online, DEFAULTS.online)
})

test('parseOptions: opção desconhecida e número inválido são erro', () => {
  assert.throws(() => parseOptions(['--membros', '1']), /desconhecida/)
  assert.throws(() => parseOptions(['--members', 'muitos']), /número/)
})

test('photoFor: a maioria leve e a mais pesada em pouca gente', () => {
  const files = ['g1.jpg', 'm1.jpg', 'n1.png', 'p1.jpg', 'p2.jpg', 'w1.webp', 'x1.jpg']
  const got = Array.from({ length: 1000 }, (_, i) => photoFor(i, 1000, files)[0])
  const count = (p) => got.filter((g) => g === p).length
  assert.equal(count('p'), 700)
  assert.equal(count('x'), 5)
})

test('photoFor: sem as faixas esperadas usa o que houver', () => {
  assert.equal(photoFor(1, 4, ['a.png', 'b.png']), 'b.png')
})

test('seedSQL: escapa aspas e deixa sem foto quem não tem', () => {
  const sql = seedSQL({ serverId: 's', people: [{ id: '1', username: 'a', name: "D'Ávila", avatar: null, xp: 3, effect: 'fire' }] })
  assert.match(sql, /'D''Ávila', NULL, 3, 'fire'\)/)
})

test('nameEffectFor: uma pessoa em cada seis tem o nome animado, com todos os efeitos', () => {
  const got = Array.from({ length: 600 }, (_, i) => nameEffectFor(i)).filter((e) => e !== 'solid')
  assert.equal(got.length, 100)
  assert.equal(new Set(got).size, 10)
})

test('latency e medianRun', () => {
  assert.deepEqual(latency([]), { p50: null, p95: null, max: null })
  assert.equal(latency([1, 2, 30]).max, 30)
  assert.deepEqual(medianRun([{ a: 1, b: null }, { a: 3 }, { a: 2 }]), { a: 2, b: null })
})

test('tabelas: diferença com sinal e traço quando falta', () => {
  const table = formatComparison({ label: 'antes', metrics: { x: 200, y: 1 } }, { label: 'depois', metrics: { x: 50, z: 2 } })
  assert.match(table, /\| x \| 200 \| 50\.0 \| −75% \|/)
  assert.match(table, /\| y \| 1\.0 \| — \| — \|/)
  assert.match(formatRun({ metrics: { x: 1.23 } }), /\| x \| 1\.2 \|/)
})
