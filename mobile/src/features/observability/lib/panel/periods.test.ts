import { daysIn, PERIODS } from './periods'

describe('daysIn', () => {
  it('mantém o período ao trocar de aba, e volta ao padrão quando a aba não o tem', () => {
    expect(daysIn(PERIODS, 14)).toBe(14)
    expect(daysIn([7, 30], 14)).toBe(7)
    expect(daysIn(PERIODS, 30)).toBe(7)
  })
})
