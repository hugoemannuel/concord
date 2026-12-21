import { describe, expect, it } from 'vitest'
import { isOwnSuperEcho, markOwnSuper, OWN_ECHO_MS } from './ownSuperReactions'

describe('ownSuperReactions', () => {
  it('reconhece o eco do que mandei agora há pouco, só daquele emoji e mensagem', () => {
    markOwnSuper('m1', '🔥', 1000)
    expect(isOwnSuperEcho('m1', '🔥', 2000)).toBe(true)
    expect(isOwnSuperEcho('m1', '👍', 2000)).toBe(false)
    expect(isOwnSuperEcho('m2', '🔥', 2000)).toBe(false)
  })

  it('passado o prazo, já não é eco', () => {
    markOwnSuper('m1', '🔥', 1000)
    expect(isOwnSuperEcho('m1', '🔥', 1001 + OWN_ECHO_MS)).toBe(false)
  })
})
