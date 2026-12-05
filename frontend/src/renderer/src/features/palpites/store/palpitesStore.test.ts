import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/palpites', async (orig) => ({
  ...(await orig<typeof import('../api/palpites')>()),
  fetchPoints: vi.fn(),
  fetchPalpites: vi.fn(),
  openPalpite: vi.fn(),
  stakePalpite: vi.fn(),
  setPalpiteExcess: vi.fn(),
  lockPalpite: vi.fn(),
  resolvePalpite: vi.fn(),
  cancelPalpite: vi.fn()
}))

import { ApiError } from '../../../shared/api/client'
import {
  cancelPalpite,
  fetchPalpites,
  fetchPoints,
  lockPalpite,
  openPalpite,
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
    cancelPalpite
  ]) {
    vi.mocked(fn).mockReset()
  }
})

describe('carregar', () => {
  it('load guarda os palpites da call', async () => {
    vi.mocked(fetchPalpites).mockResolvedValue(listOf([palpite]))
    await st().load('c1')
    expect(fetchPalpites).toHaveBeenCalledWith('c1')
    expect(st().byCall.c1).toEqual([palpite])
  })

  it('load guarda quem tem LoL e se eu modero a call', async () => {
    vi.mocked(fetchPalpites).mockResolvedValue(
      listOf([palpite], { lol_sharers: ['mugis'], can_moderate: true })
    )
    await st().load('c1')
    expect(st().metaByCall.c1).toEqual({ lol_sharers: ['mugis'], can_moderate: true })
  })

  it('load tira da memória o encerrado que a lista não traz mais e guarda o recém-chegado', async () => {
    const ended = { ...palpite, id: 'old', status: 'resolved' as const }
    const arrived = { ...palpite, id: 'new', created_at: new Date().toISOString() }
    st().handleWsEvent({ type: 'palpite:update', payload: { palpite: ended } })
    st().handleWsEvent({ type: 'palpite:update', payload: { palpite: arrived } })
    vi.mocked(fetchPalpites).mockResolvedValue(listOf([palpite]))
    await st().load('c1')
    expect(st().byCall.c1.map((p) => p.id)).toEqual(['p1', 'new'])
  })

  it('load sem rede fica com o que tinha', async () => {
    await st().load('c1')
    vi.mocked(fetchPalpites).mockRejectedValue(new Error('offline'))
    await st().load('c1')
    expect(st().byCall.c1).toEqual([])
  })

  it('loadPoints guarda o saldo e os limites', async () => {
    await st().loadPoints()
    expect(st().points).toEqual(points)
  })

  it('loadPoints aprende se a pessoa vê os palpites (prévia do time)', async () => {
    st().reset()
    expect(st().enabled).toBe(false)
    await st().loadPoints()
    expect(st().enabled).toBe(true)
    vi.mocked(fetchPoints).mockResolvedValue({ ...points, enabled: false, points: 0 })
    await st().loadPoints()
    expect(st().enabled).toBe(false)
  })

  it('forgetCall tira a call que acabou', async () => {
    vi.mocked(fetchPalpites).mockResolvedValue(listOf([palpite]))
    await st().load('c1')
    st().forgetCall('c1')
    expect(st().byCall.c1).toBeUndefined()
    expect(st().metaByCall.c1).toBeUndefined()
  })
})

describe('painel', () => {
  it('showPanel abre para a live, carrega call e pontos; hidePanel fecha', async () => {
    st().showPanel('c1', 'mugis')
    expect(st().panelFor).toBe('mugis')
    await flush()
    expect(fetchPalpites).toHaveBeenCalledWith('c1')
    expect(fetchPoints).toHaveBeenCalled()
    st().hidePanel()
    expect(st().panelFor).toBeNull()
  })

  it('togglePanel na mesma live fecha', () => {
    st().togglePanel('c1', 'mugis')
    expect(st().panelFor).toBe('mugis')
    st().togglePanel('c1', 'mugis')
    expect(st().panelFor).toBeNull()
  })
})

describe('ações', () => {
  it('open manda o pedido e guarda o palpite novo', async () => {
    vi.mocked(openPalpite).mockResolvedValue(palpite)
    const input = {
      sharer_id: 'mugis',
      question: 'Mugis ganha essa?',
      option_a: 'Ganha',
      option_b: 'Perde',
      mode: 'manual' as const,
      window_seconds: 180
    }
    expect(await st().open('c1', input)).toBe(true)
    expect(openPalpite).toHaveBeenCalledWith('c1', input)
    expect(st().byCall.c1).toEqual([palpite])
    expect(st().busy).toBe(false)
  })

  it('erro do servidor vira texto e a ação devolve false', async () => {
    vi.mocked(openPalpite).mockRejectedValue(new ApiError(409, 'x', 'game_too_old'))
    const ok = await st().open('c1', {
      sharer_id: 'mugis',
      question: 'Q?',
      option_a: 'Ganha',
      option_b: 'Perde',
      mode: 'lol',
      window_seconds: 180
    })
    expect(ok).toBe(false)
    expect(st().error).toBe(
      'A partida já está adiantada. Abra o próximo palpite no começo do jogo.'
    )
    st().clearError()
    expect(st().error).toBeNull()
  })

  it('not_eligible com motivo usa o texto do motivo', async () => {
    vi.mocked(stakePalpite).mockRejectedValue(
      new ApiError(403, 'x', 'not_eligible', { blocked: 'guest' })
    )
    expect(await st().stake('p1', 'a', 50)).toBe(false)
    expect(st().error).toBe('Contas de convidado só olham os palpites.')
  })

  it('stake guarda o palpite com o "my" e confere o saldo de novo', async () => {
    const mine = {
      ...palpite,
      total_a: 50,
      count_a: 1,
      my: { option: 'a' as const, points: 50, payout: 0 }
    }
    vi.mocked(stakePalpite).mockResolvedValue(mine)
    vi.mocked(fetchPoints).mockResolvedValue({ ...points, points: 950 })
    expect(await st().stake('p1', 'a', 50, 'keep')).toBe(true)
    expect(stakePalpite).toHaveBeenCalledWith('p1', 'a', 50, 'keep')
    expect(st().byCall.c1[0].my?.points).toBe(50)
    await flush()
    expect(st().points?.points).toBe(950)
  })

  it('setExcess troca a escolha do excesso e guarda a resposta', async () => {
    const mine = {
      ...palpite,
      my: { option: 'a' as const, points: 500, payout: 0, excess: 'keep' as const }
    }
    vi.mocked(setPalpiteExcess).mockResolvedValue(mine)
    expect(await st().setExcess('p1', 'keep')).toBe(true)
    expect(setPalpiteExcess).toHaveBeenCalledWith('p1', 'keep')
    expect(st().byCall.c1[0].my?.excess).toBe('keep')
  })

  it('lock, resolve e cancel guardam a resposta', async () => {
    vi.mocked(lockPalpite).mockResolvedValue({ ...palpite, status: 'locked' })
    await st().lock('p1')
    expect(st().byCall.c1[0].status).toBe('locked')

    vi.mocked(resolvePalpite).mockResolvedValue({ ...palpite, status: 'resolved', winner: 'b' })
    await st().resolve('p1', 'b')
    expect(resolvePalpite).toHaveBeenCalledWith('p1', 'b')
    expect(st().byCall.c1[0].winner).toBe('b')

    vi.mocked(cancelPalpite).mockResolvedValue({ ...palpite, status: 'cancelled' })
    await st().cancel('p1')
    expect(st().byCall.c1[0].status).toBe('cancelled')
  })

  it('não dispara outra ação enquanto uma está em andamento', async () => {
    let done: (p: Palpite) => void = () => {}
    vi.mocked(lockPalpite).mockReturnValue(new Promise((r) => (done = r)))
    const first = st().lock('p1')
    expect(await st().cancel('p1')).toBe(false)
    expect(cancelPalpite).not.toHaveBeenCalled()
    done({ ...palpite, status: 'locked' })
    await first
  })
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

  it('outros eventos não mexem em nada', () => {
    const before = st()
    st().handleWsEvent({ type: 'message:create', payload: {} })
    expect(st()).toBe(before)
  })
})

describe('fora da prévia do time (enabled false)', () => {
  beforeEach(() => usePalpitesStore.setState({ enabled: false }))

  it('a lista de quem está fora não guarda nada', async () => {
    vi.mocked(fetchPalpites).mockResolvedValue(listOf([palpite], { enabled: false }))
    await st().load('c1')
    expect(st().byCall.c1).toBeUndefined()
    expect(st().metaByCall.c1).toBeUndefined()
  })

  it('os eventos do WS não mexem em nada', () => {
    const before = st()
    st().handleWsEvent({ type: 'palpite:update', payload: { palpite } })
    st().handleWsEvent({ type: 'palpite:pontos', payload: { points: 1005 } })
    expect(st()).toBe(before)
    expect(fetchPalpites).not.toHaveBeenCalled()
  })
})
