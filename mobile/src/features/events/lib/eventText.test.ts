import { goingText, nextRsvp, roomText } from './eventText'

describe('eventText', () => {
  it('quem vai', () => {
    expect(goingText(0)).toBe('Ninguém confirmou ainda')
    expect(goingText(1)).toBe('1 vai')
    expect(goingText(3)).toBe('3 vão')
  })

  it('tocar na resposta marcada tira a resposta', () => {
    expect(nextRsvp(true, true)).toBeNull()
    expect(nextRsvp(null, true)).toBe(true)
    expect(nextRsvp(true, false)).toBe(false)
  })

  it('sala do evento', () => {
    expect(roomText(null, null)).toBe('A sala abre na hora de começar; só entra quem confirmou presença.')
    expect(roomText('v1', 'evento')).toBe('Sala aberta: #evento')
    expect(roomText('v1', null)).toBe('Sala aberta')
  })
})
