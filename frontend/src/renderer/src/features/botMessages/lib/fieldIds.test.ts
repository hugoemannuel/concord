import { describe, expect, it } from 'vitest'
import { describedBy } from './fieldIds'

describe('describedBy', () => {
  it('aponta só para o que está na tela', () => {
    expect(describedBy('a', {})).toBeUndefined()
    expect(describedBy('a', { help: 'x' })).toBe('a-ajuda')
    expect(describedBy('a', { error: 'e', help: 'x' })).toBe('a-erro a-ajuda')
  })
})
