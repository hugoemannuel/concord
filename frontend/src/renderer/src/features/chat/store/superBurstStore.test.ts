import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_SUPER_BURSTS, useSuperBurstStore } from './superBurstStore'

const { play, finish } = useSuperBurstStore.getState()
const bursts = (): string[] => useSuperBurstStore.getState().bursts.map((b) => b.messageId)

describe('superBurstStore', () => {
  beforeEach(() => useSuperBurstStore.setState({ bursts: [] }))
  afterEach(() => vi.unstubAllGlobals())

  it('põe em cena e tira quando acaba', () => {
    play('m1', '🔥')
    play('m2', '🔥')
    finish(useSuperBurstStore.getState().bursts[0].id)
    expect(bursts()).toEqual(['m2'])
  })

  it('tem teto de animações ao mesmo tempo', () => {
    for (let i = 0; i < MAX_SUPER_BURSTS + 5; i++) play(`m${i}`, '🔥')
    expect(bursts()).toHaveLength(MAX_SUPER_BURSTS)
  })

  it('com "reduzir movimento" não anima', () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
    play('m1', '🔥')
    expect(bursts()).toEqual([])
  })

  it('com a janela escondida não anima', () => {
    vi.stubGlobal('document', { hidden: true })
    play('m1', '🔥')
    expect(bursts()).toEqual([])
  })
})
