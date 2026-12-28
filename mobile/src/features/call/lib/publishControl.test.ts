import { resetCallStores, rig } from './callController.fakes'
import { useCallNoticeStore } from '../store/callNoticeStore'
import { useCameraStore } from '../store/cameraStore'
import { usePublishStore } from '../store/publishStore'
import { useScreenShareStore } from '../store/screenShareStore'

jest.mock('./sounds/soundPlayer', () => ({ playSound: jest.fn(), stopSound: jest.fn() }))

const flush = () => new Promise((r) => setImmediate(r))
const inCall = async () => {
  const r = rig()
  await r.controller.joinChannel({ id: 'v1', name: 'Geral', serverId: 's1' })
  r.media.setMicEnabled.mockClear()
  ;(r.deps.ws.send as jest.Mock).mockClear()
  return r
}

beforeEach(resetCallStores)

describe('permissões do canal no meio da chamada', () => {
  it('perder o direito de falar fecha o microfone e conta aos outros; ao voltar, abre de novo', async () => {
    const { media, deps, emitPermissions } = await inCall()
    emitPermissions({ microphone: false, stream: true })
    await flush()
    expect(media.setMicEnabled).toHaveBeenLastCalledWith(false)
    expect(deps.ws.send).toHaveBeenLastCalledWith('call:voice', { call_id: 'c1', muted: true, deafened: false })
    emitPermissions({ microphone: true, stream: true })
    await flush()
    expect(media.setMicEnabled).toHaveBeenLastCalledWith(true)
    expect(deps.ws.send).toHaveBeenLastCalledWith('call:voice', { call_id: 'c1', muted: false, deafened: false })
  })

  it('perder o direito de transmitir desliga a tela e a câmera, e os botões dizem o motivo', async () => {
    const { controller, media, deps, emitPermissions } = await inCall()
    await controller.toggleScreenShare()
    await controller.toggleCamera()
    emitPermissions({ microphone: true, stream: false })
    await flush()
    expect(useScreenShareStore.getState().sharing).toBe(false)
    expect(useCameraStore.getState().on).toBe(false)
    expect(deps.ws.send).toHaveBeenCalledWith('call:screen', { call_id: 'c1', active: false })
    media.setScreenShareEnabled.mockClear()
    media.setCameraEnabled.mockClear()
    await controller.toggleScreenShare()
    await controller.toggleCamera()
    expect(media.setScreenShareEnabled).not.toHaveBeenCalled()
    expect(media.setCameraEnabled).not.toHaveBeenCalled()
    expect(useCallNoticeStore.getState().message).toBe('Você não tem permissão para transmitir neste canal.')
  })

  it('a chamada seguinte não herda o bloqueio', async () => {
    const { controller, emitPermissions } = await inCall()
    emitPermissions({ microphone: false, stream: false })
    await controller.leave()
    emitPermissions({ microphone: false, stream: false })
    expect(usePublishStore.getState()).toMatchObject({ canSpeak: true, canStream: true })
  })
})

it('assistir e parar de assistir avisam o servidor (é de lá que sai quem está assistindo)', async () => {
  const { controller, deps, emitScreens } = await inCall()
  emitScreens(['u1', 'u2'])
  controller.watchScreen('u1')
  expect(deps.ws.send).toHaveBeenLastCalledWith('call:screen_watch', { call_id: 'c1', sharer_id: 'u1', watching: true })
  controller.stopWatching('u1')
  expect(deps.ws.send).toHaveBeenLastCalledWith('call:screen_watch', { call_id: 'c1', sharer_id: 'u1', watching: false })
})
