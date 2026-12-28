import { useCallNoticeStore } from '../store/callNoticeStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useCameraStore } from '../store/cameraStore'
import { useParticipantsStore } from '../store/participantsStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { resetCallStores, rig } from './callController.fakes'
import { handleCallEvent } from './callEvents'

jest.mock('./sounds/soundPlayer', () => ({ playSound: jest.fn() }))

const ana = { id: 'u1', username: 'ana', display_name: 'Ana' }
const session = () => useCallSessionStore.getState()
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(resetCallStores)

async function inDm() {
  const r = rig({ meId: () => 'me' })
  jest.mocked(r.deps.api.startCall).mockResolvedValue({ id: 'd1', type: 'dm', status: 'ringing', initiator_id: 'me' })
  await r.controller.callDm({ id: 'cv1', name: 'Ana' })
  handleCallEvent({ type: 'call:accept', payload: { call_id: 'd1', user: ana } }, 'me')
  await r.controller.connectIfNeeded()
  expect(session().phase).toBe('active')
  return r
}

// Regressão grave: a outra pessoa desligava a DM, o app voltava a "sem chamada" e o microfone seguia publicado.
describe('fim da chamada que não veio de mim', () => {
  it.each([
    ['a outra pessoa saiu', 'call:left', { call_id: 'd1', user: ana }],
    ['o servidor encerrou', 'call:ended', { call_id: 'd1' }]
  ])('%s: a mídia desconecta e a sala de eventos é largada', async (_nome, type, payload) => {
    const { media, deps } = await inDm()
    handleCallEvent({ type, payload }, 'me')
    await flush()
    expect(session().phase).toBe('idle')
    expect(media.disconnect).toHaveBeenCalledTimes(1)
    expect(deps.ws.unsubscribe).toHaveBeenCalledWith('call:d1')
    expect(deps.ws.send).not.toHaveBeenCalledWith('call:leave', expect.anything())
  })

  it('com a câmera e a tela no ar: as duas capturas param antes de desconectar e os estados zeram', async () => {
    const { controller, media } = await inDm()
    await controller.toggleCamera()
    await controller.toggleScreenShare()
    handleCallEvent({ type: 'call:left', payload: { call_id: 'd1', user: ana } }, 'me')
    await flush()
    expect(media.setScreenShareEnabled).toHaveBeenLastCalledWith(false)
    expect(media.setCameraEnabled).toHaveBeenLastCalledWith(false)
    expect(media.setCameraEnabled.mock.invocationCallOrder.at(-1)).toBeLessThan(media.disconnect.mock.invocationCallOrder[0]!)
    expect(useScreenShareStore.getState()).toMatchObject({ sharing: false, sharers: [], watching: [] })
    expect(useCameraStore.getState()).toMatchObject({ on: false, cameras: [] })
    expect(useParticipantsStore.getState().people).toEqual([])
  })

  it('um moderador me desconectou: diz o motivo e não manda a saída de novo', async () => {
    const { emitConnection, media, deps } = await inDm()
    emitConnection('removed')
    await flush()
    expect(useCallNoticeStore.getState().message).toBe('Um moderador desconectou você da chamada.')
    expect(media.disconnect).toHaveBeenCalledTimes(1)
    expect(deps.ws.send).not.toHaveBeenCalledWith('call:leave', expect.anything())
  })

  it('"ocupado" de uma ligação antiga não encerra a chamada de agora', async () => {
    await inDm()
    handleCallEvent({ type: 'call:busy', payload: { call_id: 'outra' } }, 'me')
    expect(session().phase).toBe('active')
  })

  it('a chamada do canal acabou durante a queda: a nova, do mesmo canal, abre no lugar', async () => {
    const { controller, media, deps } = rig()
    await controller.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' })
    jest.mocked(deps.api.startCall).mockResolvedValue({ id: 'c2', type: 'channel', status: 'active', initiator_id: 'me' })
    session().setMovedTo({ channelId: 'ch1', name: 'Geral' })
    await controller.followMove()
    expect(session()).toMatchObject({ phase: 'active', callId: 'c2', channelId: 'ch1', movedTo: null })
    expect(media.connect).toHaveBeenCalledTimes(2)
  })

  it('dá para entrar de novo na mesma chamada depois', async () => {
    const { controller, media } = rig()
    await controller.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' })
    handleCallEvent({ type: 'call:ended', payload: { call_id: 'c1' } }, 'me')
    await controller.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' })
    expect(media.connect).toHaveBeenCalledTimes(2)
    expect(session().phase).toBe('active')
  })

  it('entrar em outra logo em seguida espera a antiga terminar de desligar', async () => {
    const { controller, media } = rig()
    await controller.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' })
    let closed: () => void = () => {}
    media.disconnect.mockReturnValueOnce(new Promise((resolve) => (closed = resolve)))
    handleCallEvent({ type: 'call:ended', payload: { call_id: 'c1' } }, 'me')
    const joining = controller.joinChannel({ id: 'ch2', name: 'Jogos', serverId: 's1' })
    await flush()
    expect(media.connect).toHaveBeenCalledTimes(1)
    closed()
    await joining
    expect(media.connect).toHaveBeenCalledTimes(2)
  })
})

// Regressão: desistir enquanto "Conectando…" punha a pessoa de volta na chamada quando o servidor respondia.
describe('desistir antes de conectar', () => {
  it('a resposta que chega depois não entra: avisa a saída e não abre a mídia', async () => {
    const { controller, media, deps } = rig()
    let answer: (call: never) => void = () => {}
    jest.mocked(deps.api.startCall).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const joining = controller.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' })
    await flush()
    await controller.leave()
    answer({ id: 'c1', type: 'channel', status: 'active' } as never)
    await joining
    expect(session()).toMatchObject({ phase: 'idle', callId: null })
    expect(media.connect).not.toHaveBeenCalled()
    expect(deps.ws.send).toHaveBeenCalledWith('call:leave', { call_id: 'c1' })
  })

  it('a conexão que falha porque eu saí não vira aviso de erro nem derruba a chamada seguinte', async () => {
    const { controller, media } = rig()
    let refuse: (err: Error) => void = () => {}
    media.connect.mockReturnValueOnce(new Promise((_, reject) => (refuse = reject)))
    const first = controller.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' })
    await flush()
    await controller.leave()
    const second = controller.joinChannel({ id: 'ch2', name: 'Jogos', serverId: 's1' })
    refuse(new Error('aborted'))
    await Promise.all([first, second])
    expect(session()).toMatchObject({ phase: 'active', channelId: 'ch2' })
  })
})
