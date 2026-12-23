import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShowAction } from './festiveShow'
import { startShow } from './showDriver'
import type { WavePlan } from './wavePlan'

const MIN = 60_000
beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

/** Liga o show com sorteio fixo (rand = 0: as esperas mínimas) e devolve o que foi disparado. */
function setup(canPlay = () => true): { actions: ShowAction[]; stop: () => void } {
  const actions: ShowAction[] = []
  const stop = startShow({ dispatch: (a) => void actions.push(a), canPlay, rand: () => 0 })
  return { actions, stop }
}
const types = (actions: ShowAction[]): string[] => actions.map((a) => a.type)

describe('quem dispara o trenó e os presentes', () => {
  it('o trenó passa logo depois de abrir (25 s) e depois de 4 em 4 minutos, no mínimo', () => {
    const { actions, stop } = setup()
    vi.advanceTimersByTime(24_999)
    expect(types(actions)).toEqual([])
    vi.advanceTimersByTime(1)
    expect(types(actions)).toEqual(['fly'])
    vi.advanceTimersByTime(35_000)
    expect(types(actions)).toEqual(['fly', 'wave'])
    vi.advanceTimersByTime(4 * MIN - 35_001)
    expect(types(actions).filter((t) => t === 'fly')).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(types(actions).filter((t) => t === 'fly')).toHaveLength(2)
    stop()
  })

  it('o trenó comum passa soltando presentes de enfeite pelo caminho', () => {
    const { actions, stop } = setup()
    vi.advanceTimersByTime(25_000)
    const [fly] = actions
    if (fly?.type !== 'fly') throw new Error('o trenó não passou')
    expect(fly.gifts?.length).toBeGreaterThanOrEqual(1)
    expect(fly.gifts?.every((g) => g.sleigh && g.serverId === undefined && g.delay > 0)).toBe(true)
    stop()
  })

  it('com a janela em segundo plano nada entra em cena, e a volta não reinicia a espera curta', () => {
    let playing = false
    const { actions, stop } = setup(() => playing)
    // Fora de foco na hora do primeiro trenó e da primeira leva: os dois são pulados.
    vi.advanceTimersByTime(MIN)
    expect(actions).toEqual([])
    playing = true
    // Voltou: o próximo trenó vem no ritmo normal (4 min depois do que foi pulado), não em 25 s.
    vi.advanceTimersByTime(2 * MIN)
    expect(types(actions)).toEqual(['wave'])
    vi.advanceTimersByTime(2 * MIN)
    expect(types(actions).filter((t) => t === 'fly')).toHaveLength(1)
    stop()
  })

  it('cada presente tem um id próprio, também entre levas', () => {
    const { actions, stop } = setup()
    vi.advanceTimersByTime(10 * MIN)
    const ids = actions.flatMap((a) => (a.type === 'wave' ? a.gifts.map((g) => g.id) : []))
    expect(ids.length).toBeGreaterThanOrEqual(3)
    expect(new Set(ids).size).toBe(ids.length)
    stop()
  })

  it('parar cancela tudo o que estava marcado', () => {
    const { actions, stop } = setup()
    stop()
    vi.advanceTimersByTime(30 * MIN)
    expect(actions).toEqual([])
  })
})

describe('a leva pedida ao servidor', () => {
  /** Liga o show com o servidor respondendo `plan` (ou recusando, se for um erro). */
  function served(plan: WavePlan | Error, canPlay = () => true): { actions: ShowAction[]; stop: () => void; asked: () => number } {
    const actions: ShowAction[] = []
    let asked = 0
    const requestWave = (): Promise<WavePlan> => {
      asked++
      return plan instanceof Error ? Promise.reject(plan) : Promise.resolve(plan)
    }
    const stop = startShow({ dispatch: (a) => void actions.push(a), canPlay, rand: () => 0, requestWave })
    return { actions, stop, asked: () => asked }
  }
  const waves = (actions: ShowAction[]): Extract<ShowAction, { type: 'wave' }>[] =>
    actions.filter((a): a is Extract<ShowAction, { type: 'wave' }> => a.type === 'wave')

  it('os presentes entram com o id e a raridade que o servidor sorteou', async () => {
    const { actions, stop } = served({ kind: 'server', gifts: [{ id: 'a', kind: 'comum' }, { id: 'b', kind: 'raro' }], santa: false })
    await vi.advanceTimersByTimeAsync(MIN)
    expect(waves(actions)).toHaveLength(1)
    expect(waves(actions)[0].gifts.map((g) => [g.serverId, g.kind])).toEqual([['a', 'comum'], ['b', 'raro']])
    stop()
  })

  it('cedo demais ou fora da temporada: não cai nada', async () => {
    const { actions, stop, asked } = served({ kind: 'none' })
    await vi.advanceTimersByTimeAsync(MIN)
    expect(asked()).toBe(1)
    expect(waves(actions)).toEqual([])
    stop()
  })

  it('sem servidor (ou com o pedido falhando) cai a leva de enfeite, que não conta', async () => {
    for (const plan of [{ kind: 'local' } as const, new Error('sem rede')]) {
      const { actions, stop } = served(plan)
      await vi.advanceTimersByTimeAsync(MIN)
      expect(waves(actions)).toHaveLength(1)
      expect(waves(actions)[0].gifts.every((g) => g.kind === 'comum' && g.serverId === undefined)).toBe(true)
      stop()
    }
  })

  it('com a janela sem foco nem pede a leva; se perdeu o foco esperando a resposta, não entra nada', async () => {
    const hidden = served({ kind: 'local' }, () => false)
    await vi.advanceTimersByTimeAsync(MIN)
    expect(hidden.asked()).toBe(0)
    hidden.stop()

    let playing = true
    const actions: ShowAction[] = []
    let answer: (plan: WavePlan) => void = () => {}
    const stop = startShow({
      dispatch: (a) => void actions.push(a),
      canPlay: () => playing,
      rand: () => 0,
      requestWave: () => new Promise<WavePlan>((resolve) => (answer = resolve))
    })
    await vi.advanceTimersByTimeAsync(MIN)
    playing = false
    answer({ kind: 'local' })
    await vi.advanceTimersByTimeAsync(0)
    expect(waves(actions)).toEqual([])
    stop()
  })

  it('o Papai Noel dourado entra na hora e solta o presente dourado quando chega ao meio da janela', async () => {
    const { actions, stop } = served({ kind: 'server', gifts: [{ id: 'ouro', kind: 'dourado' }], santa: true })
    await vi.advanceTimersByTimeAsync(MIN)
    const golden = actions.find((a) => a.type === 'fly' && a.pass.golden)
    if (golden?.type !== 'fly') throw new Error('o trenó dourado não entrou')
    expect(waves(actions)).toEqual([])
    await vi.advanceTimersByTimeAsync(golden.pass.duration * 500 - 1)
    expect(waves(actions)).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(waves(actions)[0].gifts).toMatchObject([{ serverId: 'ouro', kind: 'dourado' }])
    stop()
  })

  it('parar cancela também o presente dourado que ia cair', async () => {
    const { actions, stop } = served({ kind: 'server', gifts: [{ id: 'ouro', kind: 'dourado' }], santa: true })
    await vi.advanceTimersByTimeAsync(MIN)
    stop()
    await vi.advanceTimersByTimeAsync(30_000)
    expect(waves(actions)).toEqual([])
  })
})
