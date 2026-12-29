import { ApiError } from '../../../shared/api/client'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useParticipantsStore } from '../store/participantsStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { resetCallStores } from './callController.fakes'
import { rejoinChannelCall } from './channelRejoin'

jest.mock('./sounds/soundPlayer', () => ({ playSound: jest.fn() }))

const session = () => useCallSessionStore.getState()
const open = { call: { id: 'c1', type: 'channel' as const, initiator_id: 'u1', status: 'active' as const }, participants: [] }
const deps = () => ({
  getCallState: jest.fn().mockResolvedValue(open),
  startCall: jest.fn().mockResolvedValue({ ...open.call }),
  ws: { send: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }
})

beforeEach(() => {
  resetCallStores()
  useVoiceControlsStore.setState({ muted: true, deafened: false, mutedBeforeDeafen: false })
  session().begin({ callId: 'c1', kind: 'channel', phase: 'active', channelId: 'ch1', serverId: 's1', name: 'Geral' })
})

// Regressão: a internet oscilava, o servidor me tirava do canal, e eu seguia falando sem aparecer na lista de ninguém.
describe('rejoinChannelCall', () => {
  it('entra de novo no mesmo canal, volta a receber os eventos e conta como eu estou', async () => {
    useScreenShareStore.getState().setSharing(true)
    useScreenShareStore.getState().setWatching(['u1'])
    const d = deps()
    expect(await rejoinChannelCall(d)).toBe(true)
    expect(d.startCall).toHaveBeenCalledWith({ type: 'channel', channel_id: 'ch1' })
    expect(d.ws.subscribe).toHaveBeenCalledWith('call:c1')
    expect(d.ws.send).toHaveBeenCalledWith('call:voice', { call_id: 'c1', muted: true, deafened: false })
    expect(d.ws.send).toHaveBeenCalledWith('call:screen', { call_id: 'c1', active: true })
    expect(d.ws.send).toHaveBeenCalledWith('call:screen_watch', { call_id: 'c1', sharer_id: 'u1', watching: true })
  })

  it('a chamada acabou enquanto eu estava fora, e não há mais ninguém: abre a nova do mesmo canal', async () => {
    const d = deps()
    d.getCallState.mockRejectedValue(new ApiError(404, 'not found'))
    expect(await rejoinChannelCall(d)).toBe(false)
    expect(d.startCall).not.toHaveBeenCalled()
    expect(session().movedTo).toEqual({ channelId: 'ch1', name: 'Geral' })
  })

  it('acabou para o servidor, mas ainda há gente na sala: não separa ninguém', async () => {
    useParticipantsStore.getState().upsert({ id: 'u1', username: 'ana', display_name: 'Ana' })
    const d = deps()
    d.getCallState.mockRejectedValue(new ApiError(404, 'not found'))
    expect(await rejoinChannelCall(d)).toBe(false)
    expect(session()).toMatchObject({ phase: 'active', movedTo: null })
  })

  it('servidor fora do ar, ou entrada recusada: segue com a voz e tenta na próxima reconexão', async () => {
    const d = deps()
    d.getCallState.mockRejectedValue(new Error('rede'))
    expect(await rejoinChannelCall(d)).toBe(false)
    d.getCallState.mockResolvedValue(open)
    d.startCall.mockRejectedValue(new ApiError(403, 'no'))
    expect(await rejoinChannelCall(d)).toBe(false)
    expect(session()).toMatchObject({ phase: 'active', movedTo: null })
  })

  it('saí enquanto o servidor respondia: não volto a ser registrado', async () => {
    const d = deps()
    d.getCallState.mockImplementation(async () => {
      session().reset()
      return open
    })
    expect(await rejoinChannelCall(d)).toBe(false)
    expect(d.startCall).not.toHaveBeenCalled()
  })
})
