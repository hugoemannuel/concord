import { decorationBox, nameplateFade } from './cosmetics'

describe('decorationBox', () => {
  it('a moldura é 1,25x o avatar e fica centralizada (igual ao desktop)', () => {
    expect(decorationBox(40)).toEqual({ side: 50, offset: -5 })
    expect(decorationBox(36)).toEqual({ side: 45, offset: -5 })
    expect(decorationBox(112)).toEqual({ side: 140, offset: -14 })
  })
})

describe('nameplateFade', () => {
  it('degradê da cor do fundo para transparente, para o nome continuar legível', () => {
    expect(nameplateFade('#2b2d31')).toBe('linear-gradient(90deg, #2b2d31 10%, transparent 80%)')
  })
})
