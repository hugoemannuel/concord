import assert from 'node:assert/strict'
import test from 'node:test'
import { isFresh } from './build-note-clip.mjs'

test('o cortador do app Android é o do desktop de agora', async () => {
  assert.ok(await isFresh(), 'mudou frontend/.../features/noteMusic: rode node scripts/build-note-clip.mjs')
})
