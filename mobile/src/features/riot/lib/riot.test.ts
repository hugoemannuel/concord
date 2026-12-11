import { errorMessage, parseRiotId, platformLabel } from './riot'

describe('riot', () => {
  it('Riot ID no formato nome#tag', () => {
    expect(parseRiotId(' Mugis # BR1 ')).toEqual({ name: 'Mugis', tag: 'BR1', id: 'Mugis#BR1' })
    expect(parseRiotId('Mugis')).toBeNull()
    expect(parseRiotId('ab#BR1')).toBeNull()
    expect(parseRiotId('Mugis#B')).toBeNull()
  })
  it('regiões e erros', () => {
    expect(platformLabel('br1')).toBe('Brasil (BR)')
    expect(platformLabel('xx9')).toBe('XX9')
    expect(errorMessage('rate_limited')).toBe('A Riot pediu uma pausa. Tente de novo em instantes.')
    expect(errorMessage()).toBe('Não deu para salvar agora. Tente de novo em instantes.')
  })
})
