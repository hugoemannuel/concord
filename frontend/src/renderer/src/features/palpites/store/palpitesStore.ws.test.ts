// Os eventos do WS (palpite:update e palpite:pontos) no store dos palpites.
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/palpites', async (orig) => ({
  ...(await orig<typeof import('../api/palpites')>()),
  fetchPoints: vi.fn(),
  fetchPalpites: vi.fn(),
  openPalpite: vi.fn(),
  stakePalpite: vi.fn(),
  setPalpiteExcess: vi.fn(),
  acceptCancel: vi.fn(),
  refuseCancel: vi.fn(),
  lockPalpite: vi.fn(),
  resolvePalpite: vi.fn(),
  cancelPalpite: vi.fn()
}))

import {
  acceptCancel,
  cancelPalpite,
  fetchPalpites,
  fetchPoints,
  lockPalpite,
  openPalpite,
  refuseCancel,
  resolvePalpite,
  setPalpiteExcess,
  stakePalpite,
  type Palpite,
  type PalpiteList,
  type PointsView
} from '../api/palpites'
import { usePalpitesStore } from './palpitesStore'

const palpite: Palpite = {
  id: 'p1',
  call_id: 'c1',
  sharer_id: 'mugis',
  opener_id: 'ana',
  question: 'Mugis ganha essa?',
  option_a: 'Ganha',
  option_b: 'Perde',
  mode: 'manual',
  status: 'open',
  winner: '',
  closes_at: '2026-12-03T12:03:00Z',
  created_at: '2026-12-03T12:00:00Z',
  total_a: 0,
  total_b: 0,
  count_a: 0,
  count_b: 0,
  auto: null,
  my: null
}

const points: PointsView = {
  enabled: true,
  points: 1000,
  min_stake: 10,
  max_stake: 500,
  windows: [60, 180, 300, 600],
  can_play: true,
  blocked: ''
}

const listOf = (palpites: Palpite[], over: Partial<PalpiteList> = {}): PalpiteList => ({
  enabled: true,
  palpites,
  lol_sharers: [],
  tft_sharers: [],
  dota_sharers: [],
  cs2_sharers: [],
  can_moderate: false,
  ...over
})

const st = (): ReturnType<typeof usePalpitesStore.getState> => usePalpitesStore.getState()
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

beforeEach(() => {
  st().reset()
  // Quem vê os palpites (a prévia do time tem os testes dela no fim).
  usePalpitesStore.setState({ enabled: true })
  vi.mocked(fetchPoints).mockReset().mockResolvedValue(points)
  vi.mocked(fetchPalpites).mockReset().mockResolvedValue(listOf([]))
  for (const fn of [
    openPalpite,
    stakePalpite,
    setPalpiteExcess,
    lockPalpite,
    resolvePalpite,
    cancelPalpite,
    acceptCancel,
    refuseCancel
  ]) {
    vi.mocked(fn).mockReset()
  }
})

describe('eventos do WS', () => {
  it('palpite:update sem "my" guarda o "my" local', async () => {
    vi.mocked(fetchPalpites).mockResolvedValue(
      listOf([{ ...palpite, my: { option: 'a', points: 50, payout: 0 } }])
    )
    await st().load('c1')
    st().handleWsEvent({
      type: 'palpite:update',
      payload: { palpite: { ...palpite, total_a: 300, count_a: 3, my: undefined } }
    })
    const p = st().byCall.c1[0]
    expect(p.total_a).toBe(300)
    expect(p.my).toEqual({ option: 'a', points: 50, payout: 0 })
  })

  it('palpite:update de palpite novo entra na lista da call', () => {
    st().handleWsEvent({ type: 'palpite:update', payload: { palpite } })
    expect(st().byCall.c1).toEqual([{ ...palpite, my: null }])
  })

  it('resolvido com palpite meu: busca de novo para saber o prêmio e o saldo', async () => {
    vi.mocked(fetchPalpites).mockResolvedValue(
      listOf([{ ...palpite, my: { option: 'a', points: 50, payout: 0 } }])
    )
    await st().load('c1')
    await st().loadPoints()
    vi.mocked(fetchPalpites).mockClear()
    vi.mocked(fetchPoints).mockClear()
    st().handleWsEvent({
      type: 'palpite:update',
      payload: { palpite: { ...palpite, status: 'resolved', winner: 'a' } }
    })
    await flush()
    expect(fetchPalpites).toHaveBeenCalledWith('c1')
    expect(fetchPoints).toHaveBeenCalled()
  })

  it('travou com palpite meu: busca de novo para saber o que voltou', async () => {
    vi.mocked(fetchPalpites).mockResolvedValue(
      listOf([{ ...palpite, my: { option: 'a', points: 500, payout: 0 } }])
    )
    await st().load('c1')
    vi.mocked(fetchPalpites).mockClear()
    const back = { option: 'a' as const, points: 100, payout: 0, staked: 500, returned: 400 }
    vi.mocked(fetchPalpites).mockResolvedValue(listOf([{ ...palpite, status: 'locked', my: back }]))
    st().handleWsEvent({
      type: 'palpite:update',
      payload: { palpite: { ...palpite, status: 'locked' } }
    })
    await flush()
    expect(fetchPalpites).toHaveBeenCalledWith('c1')
    expect(st().byCall.c1[0].my?.returned).toBe(400)
    // De novo travado (outro aviso): não busca outra vez.
    vi.mocked(fetchPalpites).mockClear()
    st().handleWsEvent({
      type: 'palpite:update',
      payload: { palpite: { ...palpite, status: 'locked' } }
    })
    expect(fetchPalpites).not.toHaveBeenCalled()
  })

  it('pedido de cancelamento novo com palpite meu: busca de novo para saber se me perguntaram', async () => {
    const locked = { ...palpite, status: 'locked' as const }
    vi.mocked(fetchPalpites).mockResolvedValue(
      listOf([{ ...locked, my: { option: 'a', points: 100, payout: 0 } }])
    )
    await st().load('c1')
    vi.mocked(fetchPalpites).mockClear()
    const asked = { by: 'caio', accepted: 0, needed: 1, mine: 'pending' as const }
    vi.mocked(fetchPalpites).mockResolvedValue(
      listOf([{ ...locked, my: { option: 'a', points: 100, payout: 0 }, cancel_request: asked }])
    )
    const room = { by: 'caio', accepted: 0, needed: 1 }
    st().handleWsEvent({
      type: 'palpite:update',
      payload: { palpite: { ...locked, cancel_request: room } }
    })
    await flush()
    expect(fetchPalpites).toHaveBeenCalledWith('c1')
    expect(st().byCall.c1[0].cancel_request?.mine).toBe('pending')
    // O mesmo pedido de novo (alguém aceitou): guarda o mine, sem buscar.
    vi.mocked(fetchPalpites).mockClear()
    st().handleWsEvent({
      type: 'palpite:update',
      payload: { palpite: { ...locked, cancel_request: { ...room, accepted: 1, needed: 2 } } }
    })
    expect(fetchPalpites).not.toHaveBeenCalled()
    expect(st().byCall.c1[0].cancel_request).toEqual({ ...asked, accepted: 1, needed: 2 })
  })

  it('resolvido sem palpite meu não busca nada', () => {
    st().handleWsEvent({
      type: 'palpite:update',
      payload: { palpite: { ...palpite, status: 'resolved', winner: 'a' } }
    })
    expect(fetchPalpites).not.toHaveBeenCalled()
  })

  it('palpite:pontos troca o saldo (só se já carregou)', async () => {
    st().handleWsEvent({ type: 'palpite:pontos', payload: { points: 1005 } })
    expect(st().points).toBeNull()
    await st().loadPoints()
    st().handleWsEvent({ type: 'palpite:pontos', payload: { points: 1005 } })
    expect(st().points?.points).toBe(1005)
  })

  it('palpite:pontos traz o saldo exato', async () => {
    await st().loadPoints()
    st().handleWsEvent({ type: 'palpite:pontos', payload: { points: 12, balance_cents: 1250 } })
    expect(st().points).toMatchObject({ points: 12, balance_cents: 1250 })
  })

  it('creditos:saldo é o mesmo saldo: os pontos acompanham a compra', async () => {
    vi.mocked(fetchPoints).mockResolvedValue({ ...points, balance_cents: 100000 })
    await st().loadPoints()
    st().handleWsEvent({ type: 'creditos:saldo', payload: { balance_cents: 102550 } })
    expect(st().points).toMatchObject({ points: 1025, balance_cents: 102550 })
  })

  it('creditos:saldo de servidor com saldos separados não mexe nos pontos', async () => {
    await st().loadPoints()
    st().handleWsEvent({ type: 'creditos:saldo', payload: { balance_cents: 5 } })
    expect(st().points?.points).toBe(1000)
  })

  it('outros eventos não mexem em nada', () => {
    const before = st()
    st().handleWsEvent({ type: 'message:create', payload: {} })
    expect(st()).toBe(before)
  })
})
