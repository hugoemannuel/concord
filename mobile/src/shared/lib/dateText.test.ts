import { dateTextOf, isoDateOf, isTime, maskDate, maskTime } from './dateText'

describe('data e hora digitadas', () => {
  it('põe as barras e os dois-pontos, e deixa apagar', () => {
    expect(maskDate('24')).toBe('24')
    expect(maskDate('241')).toBe('24/1')
    expect(maskDate('24122026')).toBe('24/12/2026')
    expect(maskDate('24/')).toBe('24')
    expect(maskTime('2030')).toBe('20:30')
    expect(maskTime('20:')).toBe('20')
  })

  it('converte só data completa e que existe', () => {
    expect(isoDateOf('24/12/2026')).toBe('2026-12-24')
    expect(isoDateOf('31/02/2026')).toBe('')
    expect(isoDateOf('24/12/26')).toBe('')
    expect(dateTextOf('2026-12-24T20:30')).toBe('24/12/2026')
  })

  it('confere a hora', () => {
    expect(['00:00', '23:59'].every(isTime)).toBe(true)
    expect(['24:00', '12:60', '9:30', ''].some(isTime)).toBe(false)
  })
})
