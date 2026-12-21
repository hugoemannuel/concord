import { describe, expect, it, vi } from 'vitest'
import { stableBy } from './stableBy'

describe('stableBy', () => {
  it('a mesma chave devolve o mesmo objeto, sem recalcular (também quando é undefined)', () => {
    const build = vi.fn((n: number) => (n ? { n } : undefined))
    const get = stableBy(build)
    expect(get('a', 1)).toBe(get('a', 1))
    expect(get('zero', 0)).toBeUndefined()
    get('zero', 0)
    expect(build).toHaveBeenCalledTimes(2)
  })

  it('não cresce sem fim', () => {
    const get = stableBy((n: number) => ({ n }))
    const first = get('0', 0)
    for (let i = 1; i <= 500; i++) get(String(i), i)
    expect(get('0', 0)).not.toBe(first)
  })
})
