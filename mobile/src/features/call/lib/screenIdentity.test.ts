import { isScreenHelper, mediaOwner } from './screenIdentity'

describe('dono da mídia do participante "tela"', () => {
  it('a tela publicada por `<id>:screen` é da pessoa dona', () => {
    expect(mediaOwner('ana:screen')).toBe('ana')
    expect(isScreenHelper('ana:screen')).toBe(true)
  })

  it('a pessoa é dona da própria mídia', () => {
    expect(mediaOwner('ana')).toBe('ana')
    expect(isScreenHelper('ana')).toBe(false)
    expect(isScreenHelper(':screen')).toBe(false)
  })
})
