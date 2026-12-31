import { currentGame, foldGames, GAME_GRACE_MS, type GameEvent } from './phoneGames'

const FF = 'com.dts.freefireth'
const T0 = 1_000_000
const ev = (open: boolean, at: number, over: Partial<GameEvent> = {}): GameEvent => ({ app: FF, label: 'Free Fire', screen: 'Main', open, at: T0 + at, ...over })
const after = (events: GameEvent[], at: number) => currentGame(foldGames({}, events), T0 + at)

describe('jogo na tela do celular', () => {
  it('abriu: conta desde a hora em que abriu', () => {
    expect(after([ev(true, 0)], 3_600_000)).toEqual({ name: 'Free Fire', startedAt: T0 })
  })

  it('saiu há pouco ainda vale; passado o prazo, some', () => {
    const events = [ev(true, 0), ev(false, 10_000)]
    expect(after(events, 10_000 + GAME_GRACE_MS)).toEqual({ name: 'Free Fire', startedAt: T0 })
    expect(after(events, 10_001 + GAME_GRACE_MS)).toBeNull()
  })

  it('voltar logo mantém o começo; voltar depois conta de novo', () => {
    expect(after([ev(true, 0), ev(false, 10_000), ev(true, 40_000)], 50_000)?.startedAt).toBe(T0)
    expect(after([ev(true, 0), ev(false, 10_000), ev(true, 500_000)], 500_001)?.startedAt).toBe(T0 + 500_000)
  })

  // O Android avisa que a tela velha saiu depois de a nova já ter aberto.
  it('trocar de tela dentro do jogo não encerra', () => {
    const events = [ev(true, 0, { screen: 'Menu' }), ev(true, 5_000, { screen: 'Partida' }), ev(false, 5_100, { screen: 'Menu' })]
    expect(after(events, 5_000_000)).toEqual({ name: 'Free Fire', startedAt: T0 })
  })

  it('reler os mesmos eventos não muda nada', () => {
    const events = [ev(true, 0), ev(false, 10_000), ev(true, 20_000), ev(false, 30_000)]
    const once = foldGames({}, events)
    expect(foldGames(once, events.slice(2))).toEqual(once)
  })

  it('o jogo na tela ganha do que acabou de sair', () => {
    const roblox = { app: 'com.roblox.client', label: 'Roblox' }
    expect(after([ev(true, 0, roblox), ev(true, 10_000), ev(false, 20_000)], 21_000)?.name).toBe('Roblox')
  })

  it('jogo fora do catálogo leva o nome do Android, numa linha e no limite do servidor', () => {
    expect(after([ev(true, 0, { app: 'x.y', label: ' Meu\n Jogo ' })], 1)?.name).toBe('Meu Jogo')
    expect(after([ev(true, 0, { app: 'x.y', label: 'a'.repeat(90) })], 1)?.name).toHaveLength(64)
    expect(after([ev(true, 0, { app: 'x.y', label: '  ' })], 1)).toBeNull()
  })

  it('saída de um jogo que nunca abriu é ignorada', () => {
    expect(after([ev(false, 0)], 1)).toBeNull()
  })
})
