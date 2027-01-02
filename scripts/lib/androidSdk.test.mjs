import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aapt2Name, newestVersion } from './androidSdk.mjs'

test('a versão mais nova do SDK pelo número, não pela ordem do texto', () => {
  assert.equal(newestVersion(['9.0.0', '36.0.0', '37.0.0', '36.1.0']), '37.0.0')
  assert.equal(newestVersion([]), undefined)
})

test('no Windows o aapt2 é chamado pelo .exe, sem passar pelo cmd', () => {
  assert.equal(aapt2Name('win32'), 'aapt2.exe')
  assert.equal(aapt2Name('linux'), 'aapt2')
})
