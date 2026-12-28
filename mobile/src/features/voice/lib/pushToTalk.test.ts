import { normalizePushToTalk } from './pushToTalk'

describe('normalizePushToTalk', () => {
  it('aceita o que foi salvo e volta ao padrão no que veio estranho', () => {
    expect(normalizePushToTalk({ mode: 'push', releaseMs: 500 })).toEqual({ mode: 'push', releaseMs: 500 })
    expect(normalizePushToTalk({ mode: 'x', releaseMs: 7 })).toEqual({ mode: 'voice', releaseMs: 200 })
    expect(normalizePushToTalk(null)).toEqual({ mode: 'voice', releaseMs: 200 })
  })
})
