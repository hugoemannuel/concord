import { useAnnouncedLivesStore } from '../store/announcedLivesStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { resetCallStores, rig } from './callController.fakes'
import { handleCallEvent } from './callEvents'
import { SWITCH_HOLD_MS } from './liveHold'
import { playSound } from './sounds/soundPlayer'

jest.mock('./sounds/soundPlayer', () => ({ playSound: jest.fn() }))

beforeEach(resetCallStores)

async function sharing() {
  const r = rig({ meId: () => 'me' })
  await r.controller.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' })
  // A mídia avisa quem está no ar antes de o "ligar" terminar, como o LiveKit faz.
  r.media.setScreenShareEnabled.mockImplementation(async (on) => r.emitScreens(on ? ['me'] : []))
  await r.controller.toggleScreenShare()
  expect(useScreenShareStore.getState().sharing).toBe(true)
  jest.mocked(r.deps.ws.send).mockClear()
  return r
}

const screenEvents = (send: unknown) => jest.mocked(send as jest.Mock).mock.calls.filter(([type]) => type === 'call:screen').map(([, p]) => p.active)

// Regressão: parar pela barra do Android deixava o botão em "Parar de compartilhar" e o "Ao vivo" para os outros.
describe('a transmissão que o Android encerrou', () => {
  it('o botão volta a "Compartilhar tela" e o servidor fica sabendo', async () => {
    const { emitScreens, deps } = await sharing()
    emitScreens([])
    expect(useScreenShareStore.getState().sharing).toBe(false)
    expect(screenEvents(deps.ws.send)).toEqual([false])
  })

  it('a transmissão de outra pessoa que acaba não mexe na minha', async () => {
    const { emitScreens, deps } = await sharing()
    emitScreens(['me', 'u1'])
    emitScreens(['me'])
    expect(useScreenShareStore.getState().sharing).toBe(true)
    expect(screenEvents(deps.ws.send)).toEqual([])
  })

  it('parar pelo app avisa uma vez só', async () => {
    const { controller, deps } = await sharing()
    await controller.toggleScreenShare()
    expect(useScreenShareStore.getState().sharing).toBe(false)
    expect(screenEvents(deps.ws.send)).toEqual([false])
  })

  it('a rede caiu e a mídia publicou a tela de novo: quem assiste não é tirado da transmissão', async () => {
    const { emitScreens, emitConnection, deps } = await sharing()
    emitConnection('reconnecting')
    emitScreens([])
    emitScreens(['me'])
    emitConnection('connected')
    expect(useScreenShareStore.getState().sharing).toBe(true)
    expect(screenEvents(deps.ws.send)).toEqual([])
  })

  it('a tela que não voltou depois da queda deixa de constar no ar', async () => {
    const { emitScreens, emitConnection, deps } = await sharing()
    emitConnection('reconnecting')
    emitScreens([])
    emitConnection('connected')
    expect(useScreenShareStore.getState().sharing).toBe(false)
    expect(screenEvents(deps.ws.send)).toEqual([false])
  })
})

// Regressão (docs/adr/0150): quem transmite pelo app do computador trocava a janela, a imagem saía da sala por um
// instante, e quem assistia no celular era tirado da transmissão.
describe('a transmissão que assisto troca de janela', () => {
  const live = (active: boolean) => handleCallEvent({ type: 'call:screen', payload: { call_id: 'c1', user: { id: 'u1', username: 'ana', display_name: 'Ana' }, active } }, 'me')
  const watching = () => useScreenShareStore.getState().watching

  async function watch() {
    const r = rig({ meId: () => 'me' })
    await r.controller.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' })
    live(true)
    r.emitScreens(['u1'])
    r.controller.watchScreen('u1')
    r.media.watchScreen.mockClear()
    jest.mocked(playSound).mockClear()
    return r
  }

  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('a imagem some e volta: continuo assistindo, sem som de fim nem de começo', async () => {
    const { emitScreens, media } = await watch()
    emitScreens([])
    expect(watching()).toEqual(['u1'])
    expect(useScreenShareStore.getState().sharers).toEqual(['u1'])
    emitScreens(['u1'])
    jest.advanceTimersByTime(SWITCH_HOLD_MS * 2)
    expect(watching()).toEqual(['u1'])
    expect(media.watchScreen).not.toHaveBeenCalled()
    expect(playSound).not.toHaveBeenCalled()
  })

  it('acabou de verdade: sai assim que a chamada avisa, e a próxima não abre sozinha', async () => {
    const { emitScreens, media } = await watch()
    emitScreens([])
    live(false)
    expect(watching()).toEqual([])
    expect(useScreenShareStore.getState().sharers).toEqual([])
    expect(media.watchScreen).toHaveBeenCalledWith('u1', false)
    expect(playSound).toHaveBeenCalledWith('liveEnd')
  })

  it('a janela nova não veio: sai depois da espera', async () => {
    const { emitScreens, media } = await watch()
    emitScreens([])
    jest.advanceTimersByTime(SWITCH_HOLD_MS - 1)
    expect(watching()).toEqual(['u1'])
    jest.advanceTimersByTime(1)
    expect(watching()).toEqual([])
    expect(media.watchScreen).toHaveBeenCalledWith('u1', false)
  })

  it('sem o aviso da chamada, a que some da sala sai na hora', async () => {
    const { emitScreens } = await watch()
    useAnnouncedLivesStore.getState().reset()
    emitScreens([])
    expect(watching()).toEqual([])
  })

  it('a sala que avisa enquanto fecha não traz a transmissão de volta', async () => {
    const { controller, emitScreens } = await watch()
    await controller.leave()
    emitScreens(['u1'])
    expect(useScreenShareStore.getState()).toMatchObject({ sharers: [], watching: [] })
    expect(playSound).not.toHaveBeenCalledWith('liveStart')
    expect(useCallSessionStore.getState().phase).toBe('idle')
  })
})
