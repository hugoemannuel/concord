import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/festas', () => ({ markFestaSeen: vi.fn(), fetchFestas: vi.fn() }))

import { fetchFestas, markFestaSeen } from '../api/festas'
import type { Festa } from '../lib/agenda'
import { canOpen, openWhenDue, RETRY_MS, type Obstacles } from './festaAbertura'
import { useFestasStore } from './festasStore'

const START = Date.parse('2027-01-01T03:00:00Z')
const festa: Festa = {
  id: 'ano-novo-2027',
  kind: 'ano_novo',
  startsAt: START,
  endsAt: START + 86_400_000,
  seen: false
}
const free: Obstacles = { background: false, ringing: false, mustUpdate: false, typing: false }
const due = (countdown = 0): { kind: 'now'; festa: Festa; countdown: number } => ({
  kind: 'now',
  festa,
  countdown
})

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START + 60_000)
  vi.mocked(markFestaSeen).mockReset().mockResolvedValue(true)
  useFestasStore.setState({ festas: [festa], offset: 0, playing: null })
})
afterEach(() => vi.useRealTimers())

describe('dá para abrir agora?', () => {
  it('só com a pessoa olhando, sem chamada tocando nem atualização obrigatória', () => {
    expect(canOpen(due(), free)).toBe(true)
    for (const key of ['background', 'ringing', 'mustUpdate'] as const) {
      expect(canOpen(due(), { ...free, [key]: true })).toBe(false)
      expect(canOpen(due(5), { ...free, [key]: true })).toBe(false)
    }
    expect(canOpen({ kind: 'wait', ms: 10 }, free)).toBe(false)
    expect(canOpen(null, free)).toBe(false)
  })

  it('espera quem está digitando, menos na contagem da virada, que tem hora', () => {
    expect(canOpen(due(), { ...free, typing: true })).toBe(false)
    expect(canOpen(due(5), { ...free, typing: true })).toBe(true)
  })
})

describe('abrir na hora', () => {
  it('primeira vez da conta: abre e não volta mais', async () => {
    openWhenDue(due(), free, vi.fn())
    await vi.advanceTimersByTimeAsync(0)
    const s = useFestasStore.getState()
    expect(s.playing).toEqual({ festa, countdown: 0 })
    expect(s.festas[0].seen).toBe(true)
    s.stop()
    expect(useFestasStore.getState().playing).toBeNull()
  })

  it('já vista em outro aparelho: só marca', async () => {
    vi.mocked(markFestaSeen).mockResolvedValue(false)
    openWhenDue(due(), free, vi.fn())
    await vi.advanceTimersByTimeAsync(0)
    expect(useFestasStore.getState()).toMatchObject({ playing: null, festas: [{ seen: true }] })
  })

  it('a contagem desconta a demora da resposta e o relógio errado do aparelho', async () => {
    useFestasStore.setState({ offset: -2000 })
    vi.setSystemTime(START - 6000)
    vi.mocked(markFestaSeen).mockImplementation(
      () => new Promise((ok) => setTimeout(() => ok(true), 500))
    )
    openWhenDue(due(8), free, vi.fn())
    await vi.advanceTimersByTimeAsync(500)
    expect(useFestasStore.getState().playing?.countdown).toBeCloseTo(7.5)
  })

  it('servidor fora: tenta de novo, e desmontar cancela', async () => {
    vi.mocked(markFestaSeen).mockRejectedValue(new Error('sem rede'))
    const look = vi.fn()
    openWhenDue(due(), free, look)
    await vi.advanceTimersByTimeAsync(RETRY_MS)
    expect(look).toHaveBeenCalledTimes(1)
    expect(useFestasStore.getState()).toMatchObject({ playing: null, festas: [{ seen: false }] })
    const off = openWhenDue(due(), free, look)
    off()
    await vi.advanceTimersByTimeAsync(RETRY_MS * 2)
    expect(look).toHaveBeenCalledTimes(1)
  })

  it('ainda não é a hora: só marca para olhar de novo', async () => {
    const look = vi.fn()
    openWhenDue({ kind: 'wait', ms: 1000 }, free, look)
    await vi.advanceTimersByTimeAsync(999)
    expect(look).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(look).toHaveBeenCalledTimes(1)
    expect(markFestaSeen).not.toHaveBeenCalled()
  })
})

describe('a lista', () => {
  it('carrega do servidor; sem resposta fica como estava; sair da conta limpa', async () => {
    vi.mocked(fetchFestas).mockResolvedValueOnce({ festas: [{ ...festa, seen: true }], offset: 7 })
    await useFestasStore.getState().load()
    expect(useFestasStore.getState()).toMatchObject({ offset: 7, festas: [{ seen: true }] })
    vi.mocked(fetchFestas).mockRejectedValueOnce(new Error('404'))
    await useFestasStore.getState().load()
    expect(useFestasStore.getState().festas).toHaveLength(1)
    useFestasStore.getState().reset()
    expect(useFestasStore.getState()).toMatchObject({ festas: [], offset: 0, playing: null })
  })
})
