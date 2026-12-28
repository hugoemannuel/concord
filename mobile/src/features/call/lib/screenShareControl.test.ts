import { useScreenShareStore } from '../store/screenShareStore'
import { resetCallStores, rig } from './callController.fakes'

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
