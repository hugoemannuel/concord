import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextVersion } from './next-version.mjs'

test('sobe um patch acima da versão publicada', () => {
  assert.equal(nextVersion('0.6.4', '0.6.0'), '0.6.5')
})

test('package.json mais novo é a versão escolhida: sai exatamente ela', () => {
  assert.equal(nextVersion('0.6.158', '0.7.0'), '0.7.0')
})

test('depois de publicada a escolhida, volta a subir um patch', () => {
  assert.equal(nextVersion('0.7.0', '0.7.0'), '0.7.1')
  assert.equal(nextVersion('0.7.3', '0.7.0'), '0.7.4')
})

test('sem nada publicado ainda, parte do package.json', () => {
  assert.equal(nextVersion('-', '0.6.0'), '0.6.0')
  assert.equal(nextVersion('', '0.6.0'), '0.6.0')
})

test('compara número a número, não como texto', () => {
  assert.equal(nextVersion('0.6.10', '0.6.9'), '0.6.11')
})
