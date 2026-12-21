import { gateDate, gateReason, gateView } from './ageGate'

describe('gateView', () => {
  it('canal comum abre sempre', () => {
    expect(gateView(false, null)).toBe('open')
    expect(gateView(false, { status: 'underage' })).toBe('open')
  })

  it('canal 18+ só abre com a confirmação', () => {
    expect(gateView(true, { status: 'confirmed' })).toBe('open')
    expect(gateView(true, { status: 'none' })).toBe('ask')
    expect(gateView(true, { status: 'underage' })).toBe('underage')
    expect(gateView(true, { status: 'waiting' })).toBe('waiting')
    expect(gateView(true, null)).toBe('loading')
    expect(gateView(true, null, true)).toBe('ask')
  })
})

it('diz o motivo e quando dá para confirmar', () => {
  expect(gateDate('2027-01-20T15:00:00Z')).toBe('20/01/2027')
  expect(gateDate(null)).toBe('')
  expect(gateReason({ status: 'waiting', available_at: '2027-01-20T15:00:00Z' })).toContain('a partir de 20/01/2027')
  expect(gateReason({ status: 'waiting' })).toContain('depois de 30 dias')
  expect(gateReason({ status: 'underage' })).toContain('menos de 18 anos')
})
