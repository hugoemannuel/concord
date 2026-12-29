import { isSuspended, suspendedRailView, suspensionChanges } from './suspension'

const srv = (id: string, suspended_at?: string | null) => ({ id, suspended_at })
const AT = '2026-12-28T15:00:00Z'

describe('servidor suspenso', () => {
  it('só com a data; servidor antigo não manda o campo', () => {
    expect([srv('a', AT), srv('b', null), srv('c'), undefined].map(isSuspended)).toEqual([true, false, false, false])
  })

  it('diz quem foi suspenso e quem voltou entre duas listas', () => {
    const before = [srv('a'), srv('b', AT), srv('c', AT), srv('d')]
    expect(suspensionChanges(before, [srv('a', AT), srv('b', null), srv('c', AT), srv('d')])).toEqual({ suspended: ['a'], reactivated: ['b'] })
  })

  it('na primeira lista, o que já veio suspenso conta; o que saiu da lista não voltou', () => {
    expect(suspensionChanges([], [srv('a', AT), srv('b')])).toEqual({ suspended: ['a'], reactivated: [] })
    expect(suspensionChanges([srv('a', AT)], [])).toEqual({ suspended: [], reactivated: [] })
  })

  it('no trilho fica apagado e sem selos; aberto, normal', () => {
    expect(suspendedRailView(false)).toEqual({ dimmed: true, badge: 0, voice: null, requests: 0 })
    expect(suspendedRailView(true).dimmed).toBe(false)
  })
})
