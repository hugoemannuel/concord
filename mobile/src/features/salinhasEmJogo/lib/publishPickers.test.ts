import { dayOptions } from './publishPickers'

describe('dayOptions', () => {
  it('hoje, amanhã e os dias com a data', () => {
    const days = dayOptions(new Date(2026, 11, 18, 15))
    expect(days).toHaveLength(8)
    expect(days[0]).toEqual({ date: '2026-12-18', label: 'Hoje' })
    expect(days[1]).toEqual({ date: '2026-12-19', label: 'Amanhã' })
    expect(days[2]).toEqual({ date: '2026-12-20', label: 'Dom 20/12' })
    expect(days[7].date).toBe('2026-12-25')
  })
})
