import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_TYPING_ANIMATION, knownAnimation, TYPING_ANIMATIONS } from './typingAnimations'

const ROOT = path.resolve(__dirname, '../../../../../../..')

describe('catálogo das animações', () => {
  it('tem os mesmos ids do servidor, na mesma ordem', () => {
    const go = readFileSync(path.join(ROOT, 'backend/internal/typingstyle/style.go'), 'utf8')
    const list = go.match(/var animations = \[\]string\{DefaultAnimation, ([^}]*)\}/)?.[1] ?? ''
    const ids = [DEFAULT_TYPING_ANIMATION, ...[...list.matchAll(/"([^"]+)"/g)].map((m) => m[1])]
    expect(TYPING_ANIMATIONS.map((a) => a.id)).toEqual(ids)
  })

  it('id que este app não conhece cai nos pontinhos', () => {
    expect(knownAnimation('foguete')).toBe('foguete')
    expect(knownAnimation('do-futuro')).toBe('pontinhos')
    expect(knownAnimation(undefined)).toBe('pontinhos')
    expect(knownAnimation('toString')).toBe('pontinhos')
  })
})
