import { PUBLISH_GAP_MS } from './activityPublisher'
import { createPhoneActivity, GAME_POLL_MS, MUSIC_IDLE_MS, type PhoneAccess } from './phoneActivity'
import { PHONE_ACTIVITY_DEFAULT, PHONE_ACTIVITY_OFF, type PhoneActivityPrefs } from './phoneActivityPrefs'
import { GAME_GRACE_MS, type GameEvent } from './phoneGames'
import type { PlayerState } from './phoneMusic'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

const song: PlayerState = { app: 'com.spotify.music', title: 'Corcovado', artist: 'Tom', album: '', playing: true, positionMs: 0, durationMs: 1000 }

/** Um celular falso: o que o Android responde e o que chegou ao servidor. */
function phone(prefs: Partial<PhoneActivityPrefs>, access: PhoneAccess = { games: true, music: true }) {
  const world = { prefs: { ...PHONE_ACTIVITY_OFF, told: true, ...prefs }, access, events: [] as GameEvent[], states: [] as PlayerState[], musicChanged: null as null | (() => void) }
  const gameEvents = jest.fn(async (since: number) => world.events.filter((e) => e.at >= since))
  const nowPlaying = jest.fn(async () => world.states)
  const sent: [string, Record<string, unknown>][] = []
  const noteItem = jest.fn()
  const activity = createPhoneActivity({
    port: {
      access: () => world.access,
      gameEvents,
      nowPlaying,
      watchMusic: (_players, onChange) => {
        world.musicChanged = onChange
        return () => (world.musicChanged = null)
      }
    },
    prefs: () => world.prefs,
    noteItem,
    send: (type, payload) => sent.push([type, payload])
  })
  const openGame = (open = true): void => void world.events.push({ app: 'com.dts.freefireth', label: 'Free Fire', screen: 'Main', at: Date.now(), open })
  /** O que o servidor recebeu desde a última vez: "Free Fire", "Corcovado" ou "-" (limpou). */
  const received = (): unknown[] => sent.splice(0).map(([type, p]) => (type === 'activity:clear' ? `- ${String(p.kind)}` : (p.name ?? p.title)))
  return { world, activity, gameEvents, nowPlaying, noteItem, openGame, received }
}

const wait = (ms = 0): Promise<void> => jest.advanceTimersByTimeAsync(ms)

describe('jogo do celular', () => {
  it('desligado, sem acesso ou com o app sem vida: nem lê', async () => {
    const off = phone({})
    off.activity.sync(true)
    // O padrão é ligado: quem segura é o acesso do Android.
    const denied = phone({ ...PHONE_ACTIVITY_DEFAULT, told: true }, { games: false, music: false })
    denied.activity.sync(true)
    const asleep = phone({ games: true })
    asleep.activity.sync(false)
    await wait(GAME_POLL_MS * 2)
    for (const p of [off, denied, asleep]) {
      expect(p.gameEvents).not.toHaveBeenCalled()
      expect(p.nowPlaying).not.toHaveBeenCalled()
      expect(p.received()).toEqual([])
    }
  })

  it('conta nova com o acesso já liberado: nada é lido até o convite ser respondido', async () => {
    const p = phone(PHONE_ACTIVITY_DEFAULT)
    p.openGame()
    p.world.states = [song]
    p.activity.sync(true)
    p.activity.reopened()
    await wait(GAME_POLL_MS * 2)
    expect(p.gameEvents).not.toHaveBeenCalled()
    expect(p.nowPlaying).not.toHaveBeenCalled()
    expect(p.received()).toEqual([])
    p.world.prefs = { ...p.world.prefs, told: true }
    p.activity.sync(true)
    await wait()
    expect(p.received().sort()).toEqual(['Corcovado', 'Free Fire'])
  })

  it('ligado de fábrica: liberar um acesso liga só o tipo dele, sem mexer em nada na Salinha', async () => {
    const p = phone({ ...PHONE_ACTIVITY_DEFAULT, told: true }, { games: false, music: false })
    p.openGame()
    p.world.states = [song]
    p.activity.sync(true)
    await wait(GAME_POLL_MS)
    expect(p.received()).toEqual([])
    p.world.access = { games: true, music: false }
    p.activity.sync(true)
    await wait()
    expect(p.received()).toEqual(['Free Fire'])
    expect(p.nowPlaying).not.toHaveBeenCalled()
  })

  it('mostra o jogo aberto uma vez e para quando ele fecha', async () => {
    const p = phone({ games: true })
    p.openGame()
    p.activity.sync(true)
    await wait(GAME_POLL_MS * 3)
    expect(p.received()).toEqual(['Free Fire'])
    expect(p.noteItem).toHaveBeenCalledTimes(1)
    p.openGame(false)
    await wait(GAME_POLL_MS)
    expect(p.received()).toEqual([])
    await wait(GAME_GRACE_MS + GAME_POLL_MS)
    expect(p.received()).toEqual(['- game'])
  })

  it('desligar o interruptor limpa na hora e para de ler', async () => {
    const p = phone({ games: true })
    p.openGame()
    p.activity.sync(true)
    await wait()
    p.received()
    p.world.prefs = { ...p.world.prefs, games: false }
    p.activity.sync(true)
    expect(p.received()).toEqual(['- game'])
    p.gameEvents.mockClear()
    await wait(GAME_POLL_MS * 2)
    expect(p.gameEvents).not.toHaveBeenCalled()
  })

  it('leitura que termina depois de desligar não aparece', async () => {
    const p = phone({ games: true })
    p.openGame()
    p.activity.sync(true)
    p.activity.stop()
    await wait(GAME_POLL_MS)
    expect(p.received()).toEqual([])
  })

  it('esconder o jogo na lista limpa; a conexão nova recebe de novo o que vale', async () => {
    const p = phone({ games: true })
    p.openGame()
    p.activity.sync(true)
    await wait(PUBLISH_GAP_MS)
    p.received()
    p.activity.reopened()
    expect(p.received()).toEqual(['Free Fire'])
    p.world.prefs = { ...p.world.prefs, items: [{ kind: 'jogo', name: 'Free Fire', on: false, lastSeen: 0 }] }
    p.activity.sync(true)
    expect(p.received()).toEqual(['- game'])
  })

  it('erro do Android numa leitura não derruba as próximas', async () => {
    const p = phone({ games: true })
    p.gameEvents.mockRejectedValueOnce(new Error('ocupado'))
    p.openGame()
    p.activity.sync(true)
    await wait()
    expect(p.received()).toEqual([])
    await wait(GAME_POLL_MS)
    expect(p.received()).toEqual(['Free Fire'])
  })
})

describe('música do celular', () => {
  it('mostra a faixa, troca quando muda e some depois de pausada', async () => {
    const p = phone({ music: true })
    p.world.states = [song]
    p.activity.sync(true)
    await wait(PUBLISH_GAP_MS)
    p.world.states = [{ ...song, title: 'Wave' }]
    p.world.musicChanged?.()
    await wait(PUBLISH_GAP_MS)
    expect(p.received()).toEqual(['Corcovado', 'Wave'])
    expect(p.gameEvents).not.toHaveBeenCalled()

    p.world.states = [{ ...song, title: 'Wave', playing: false }]
    p.world.musicChanged?.()
    await wait(MUSIC_IDLE_MS - 1)
    expect(p.received()).toEqual([])
    await wait(1)
    expect(p.received()).toEqual(['- listening'])
  })

  it('pausa curta não some', async () => {
    const p = phone({ music: true })
    p.world.states = [song]
    p.activity.sync(true)
    await wait()
    p.world.states = [{ ...song, playing: false }]
    p.world.musicChanged?.()
    await wait(2_000)
    p.world.states = [{ ...song, positionMs: 0 }]
    p.world.musicChanged?.()
    await wait(MUSIC_IDLE_MS * 2)
    expect(p.received()).toEqual(['Corcovado'])
  })

  it('app saiu da tela sem chamada: limpa e solta o player', async () => {
    const p = phone({ music: true })
    p.world.states = [song]
    p.activity.sync(true)
    await wait()
    p.activity.sync(false)
    expect(p.received()).toEqual(['Corcovado', '- listening'])
    expect(p.world.musicChanged).toBeNull()
  })
})
