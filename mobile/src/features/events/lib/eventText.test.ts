import { durationLabel, endTimeLabel, formatWhen, goingText, nextRsvp, recurrenceLabel, roomText } from './eventText'

describe('eventText', () => {
  it('quem vai', () => {
    expect(goingText(0)).toBe('Ninguém confirmou ainda')
    expect(goingText(1)).toBe('1 vai')
    expect(goingText(3)).toBe('3 vão')
  })

  it('repetição a partir do início', () => {
    const wed = new Date(2026, 11, 2, 20, 0)
    expect(recurrenceLabel('none', wed)).toBe('Não repete')
    expect(recurrenceLabel('daily', wed)).toBe('Todo dia')
    expect(recurrenceLabel('weekly', wed)).toBe('Toda quarta-feira')
    expect(recurrenceLabel('weekly', new Date(2026, 11, 6))).toBe('Todo domingo')
    expect(recurrenceLabel('monthly', new Date(2026, 0, 31))).toBe('Todo dia 31 do mês (nos meses mais curtos, no último dia)')
  })

  it('duração e hora do fim', () => {
    expect(durationLabel(120)).toBe('2 horas')
    expect(durationLabel(45)).toBe('45 minutos')
    expect(endTimeLabel(new Date(2026, 11, 2, 20, 0).toISOString(), 90)).toBe('21:30')
    expect(formatWhen(new Date(2026, 11, 2, 20, 30).toISOString())).toMatch(/20:30/)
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
