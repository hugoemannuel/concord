import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShowAction } from './festiveShow'
import { startShow } from './showDriver'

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
