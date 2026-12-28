import { ApiError } from '../../../shared/api/client'
import { useCallNoticeStore } from '../store/callNoticeStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useIncomingCallStore } from '../store/incomingCallStore'
import { useParticipantsStore } from '../store/participantsStore'
import type { CallMedia } from './callMedia'
import { createCallController, type ControllerDeps } from './callController'

jest.mock('./sounds/soundPlayer', () => ({ playSound: jest.fn() }))

const session = () => useCallSessionStore.getState()
const turma = { id: 'g1', name: 'Turma' }

function rig() {
  const off = () => () => {}
  const media = {
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn().mockResolvedValue(undefined),
    setMicEnabled: jest.fn().mockResolvedValue(undefined),
    setListening: jest.fn(), setVolumes: jest.fn(), setScreenQuality: jest.fn(),
    onCameras: off, onScreens: off, onPeers: off, onPermissions: jest.fn(() => () => {}),
    onQuality: off, onSpeakers: off, onConnection: off
  } as unknown as CallMedia
  const deps: ControllerDeps = {
    api: {
      startCall: jest.fn().mockResolvedValue({ id: 'c1' }),
      acceptCall: jest.fn().mockResolvedValue(undefined),
      canJoinChannel: jest.fn().mockResolvedValue(undefined),
      getCallToken: jest.fn().mockResolvedValue({ token: 'tok' }),
      getScreenToken: jest.fn().mockResolvedValue({ token: 'tok-tela' }),
      endCallRequest: jest.fn(),
      getCallState: jest.fn().mockResolvedValue({ call: { id: 'c1', status: 'active' }, participants: [{ user_id: 'u1', display_name: 'Ana' }] })
    },
    media,
    ws: { send: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() },
    liveKitUrl: 'wss://sala',
    controls: () => ({ muted: false, deafened: false }),
    ensureMicPermission: jest.fn().mockResolvedValue(true),
    ensureCameraPermission: jest.fn().mockResolvedValue(true)
  }
  return { deps, media, controller: createCallController(deps) }
}

beforeEach(() => {
  session().reset()
  useParticipantsStore.getState().reset()
  useIncomingCallStore.getState().clear()
  useCallNoticeStore.getState().dismiss()
})

describe('chamada em grupo', () => {
  it('ligar: entra já conectando a mídia, com a lista de quem está', async () => {
    const { controller, deps, media } = rig()
    await controller.joinGroup(turma)
    expect(deps.api.startCall).toHaveBeenCalledWith({ type: 'group', conversation_id: 'g1' })
    expect(media.connect).toHaveBeenCalledTimes(1)
    expect(session()).toMatchObject({ callId: 'c1', kind: 'group', phase: 'active', conversationId: 'g1', name: 'Turma' })
    expect(useParticipantsStore.getState().people.map((p) => p.id)).toEqual(['u1'])
  })

  it('entrar na que está em andamento não liga para o grupo', async () => {
    const { controller, deps } = rig()
    await controller.joinGroup(turma, 'c1')
    expect(deps.api.acceptCall).toHaveBeenCalledWith('c1')
    expect(deps.api.startCall).not.toHaveBeenCalled()
    await controller.joinGroup(turma)
    expect(deps.api.startCall).not.toHaveBeenCalled() // já estou nela
  })

  it('atender o grupo que toca', async () => {
    const { controller, deps } = rig()
    useIncomingCallStore.getState().ring({ callId: 'c1', conversationId: 'g1', initiator: { id: 'u1', username: 'ana', display_name: 'Ana' }, group: { name: 'Turma', iconUrl: null } })
    await controller.acceptIncoming()
    expect(useIncomingCallStore.getState().call).toBeNull()
    expect(deps.api.acceptCall).toHaveBeenCalledWith('c1')
    expect(deps.ws.send).not.toHaveBeenCalledWith('call:accept', expect.anything())
    expect(session()).toMatchObject({ kind: 'group', name: 'Turma', phase: 'active' })
  })

  it.each([
    [404, 'Essa chamada já acabou.'],
    [403, 'Você não faz mais parte desse grupo.']
  ])('recusado com %i: avisa e fica fora, sem fantasma na call antiga', async (status, message) => {
    const { controller, deps } = rig()
    await controller.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' })
    jest.mocked(deps.api.acceptCall).mockRejectedValueOnce(new ApiError(status, 'x'))
    await controller.joinGroup(turma, 'c9')
    expect(session().phase).toBe('idle')
    expect(useCallNoticeStore.getState().message).toBe(message)
    expect(deps.ws.send).toHaveBeenCalledWith('call:leave', { call_id: 'c1' })
  })

  it('desligar antes de o servidor responder: sai da chamada que ele abriu', async () => {
    const { controller, deps, media } = rig()
    let answer: (v: { id: string }) => void = () => {}
    jest.mocked(deps.api.startCall).mockReturnValueOnce(new Promise((r) => (answer = r as never)))
    const joining = controller.joinGroup(turma)
    await new Promise((r) => setImmediate(r))
    await controller.leave()
    answer({ id: 'c1' })
    await joining
    expect(deps.ws.send).toHaveBeenCalledWith('call:leave', { call_id: 'c1' })
    expect(media.connect).not.toHaveBeenCalled()
    expect(session().phase).toBe('idle')
  })
})
