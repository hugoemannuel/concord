import { PUBLISH_GAP_MS } from './activityPublisher'
import { createPhoneActivity, GAME_POLL_MS } from './phoneActivity'
import { PHONE_ACTIVITY_DEFAULT, PHONE_ACTIVITY_OFF, type PhoneActivityPrefs } from './phoneActivityPrefs'
import { GAME_GRACE_MS, type GameEvent } from './phoneGames'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

/** Um celular falso: o que o Android responde e o que chegou ao servidor. */
function phone(prefs: Partial<PhoneActivityPrefs>, allowed = true) {
  const world = { prefs: { ...PHONE_ACTIVITY_OFF, told: true, ...prefs }, allowed, events: [] as GameEvent[] }
  const gameEvents = jest.fn(async (since: number) => world.events.filter((e) => e.at >= since))
  const sent: [string, Record<string, unknown>][] = []
  const noteItem = jest.fn()
  const activity = createPhoneActivity({
    port: {
      allowed: () => world.allowed,
      gameEvents
    },
    prefs: () => world.prefs,
    noteItem,
    send: (type, payload) => sent.push([type, payload])
  })
  const openGame = (open = true): void => void world.events.push({ app: 'com.dts.freefireth', label: 'Free Fire', screen: 'Main', at: Date.now(), open })
  /** O que o servidor recebeu desde a última vez: "Free Fire" ou "- game" (limpou). */
  const received = (): unknown[] => sent.splice(0).map(([type, p]) => (type === 'activity:clear' ? `- ${String(p.kind)}` : p.name))
  return { world, activity, gameEvents, noteItem, openGame, received }
}

const wait = (ms = 0): Promise<void> => jest.advanceTimersByTimeAsync(ms)

describe('jogo do celular', () => {
  it('desligado, sem acesso ou com o app sem vida: nem lê', async () => {
    const off = phone({})
    off.activity.sync(true)
    // O padrão é ligado: quem segura é o acesso do Android.
    const denied = phone({ ...PHONE_ACTIVITY_DEFAULT, told: true }, false)
    denied.activity.sync(true)
    const asleep = phone({ games: true })
    asleep.activity.sync(false)
    await wait(GAME_POLL_MS * 2)
    for (const p of [off, denied, asleep]) {
      expect(p.gameEvents).not.toHaveBeenCalled()
      expect(p.received()).toEqual([])
    }
  })

  it('conta nova com o acesso já liberado: nada é lido até o convite ser respondido', async () => {
    const p = phone(PHONE_ACTIVITY_DEFAULT)
    p.openGame()
    p.activity.sync(true)
    p.activity.reopened()
    await wait(GAME_POLL_MS * 2)
    expect(p.gameEvents).not.toHaveBeenCalled()
    expect(p.received()).toEqual([])
    p.world.prefs = { ...p.world.prefs, told: true }
    p.activity.sync(true)
    await wait()
    expect(p.received()).toEqual(['Free Fire'])
  })

  it('ligado de fábrica: liberar o acesso no Android basta, sem mexer em nada na Salinha', async () => {
    const p = phone({ ...PHONE_ACTIVITY_DEFAULT, told: true }, false)
    p.openGame()
    p.activity.sync(true)
    await wait(GAME_POLL_MS)
    expect(p.received()).toEqual([])
    p.world.allowed = true
    p.activity.sync(true)
    await wait()
    expect(p.received()).toEqual(['Free Fire'])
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
    p.world.prefs = { ...p.world.prefs, items: [{ name: 'Free Fire', on: false, lastSeen: 0 }] }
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
