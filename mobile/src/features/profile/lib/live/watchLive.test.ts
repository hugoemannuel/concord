import { showToast } from '../../../../shared/store/toastStore'
import { callController } from '../../../call/lib/callRuntime'
import { useCallSessionStore } from '../../../call/store/callSessionStore'
import { useScreenShareStore } from '../../../call/store/screenShareStore'
import { watchLive, type WatchRequest } from './watchLive'

jest.mock('../../../call/lib/callRuntime', () => ({ callController: { joinChannel: jest.fn(), watchScreen: jest.fn() } }))
jest.mock('../../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))

const JOIN: WatchRequest = { userId: 'u2', target: { kind: 'join', callId: 'c1', channelId: 'v1' }, channel: { name: 'Geral', serverId: 's1' } }
const entered = () => useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', channelId: 'v1' })

describe('watchLive', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(callController.joinChannel).mockReset()
    useCallSessionStore.getState().reset()
    useScreenShareStore.getState().reset()
  })
  afterEach(() => jest.useRealTimers())

  it('entra no canal, abre a chamada e assiste quando a tela chega', async () => {
    jest.mocked(callController.joinChannel).mockImplementation(async () => entered())
    const openCall = jest.fn()
    const done = watchLive(JOIN, openCall)
    await Promise.resolve()
    await Promise.resolve()
    expect(openCall).toHaveBeenCalled()
    expect(callController.watchScreen).not.toHaveBeenCalled()
    useScreenShareStore.getState().setSharers(['u2'])
    await done
    expect(callController.joinChannel).toHaveBeenCalledWith({ id: 'v1', name: 'Geral', serverId: 's1' })
    expect(callController.watchScreen).toHaveBeenCalledWith('u2')
  })

  it('não conseguiu entrar: não abre chamada nenhuma', async () => {
    const openCall = jest.fn()
    await watchLive(JOIN, openCall)
    expect(openCall).not.toHaveBeenCalled()
  })

  it('na mesma chamada, assiste direto', async () => {
    entered()
    useScreenShareStore.getState().setSharers(['u2'])
    await watchLive({ ...JOIN, target: { kind: 'watch', callId: 'c1' } }, jest.fn())
    expect(callController.joinChannel).not.toHaveBeenCalled()
    expect(callController.watchScreen).toHaveBeenCalledWith('u2')
  })

  it('a tela não chega em 15 s: avisa; saí da chamada antes: silêncio', async () => {
    jest.useFakeTimers()
    entered()
    const late = watchLive({ ...JOIN, target: { kind: 'watch', callId: 'c1' } }, jest.fn())
    await jest.advanceTimersByTimeAsync(15_000)
    await late
    expect(showToast).toHaveBeenCalledWith('A transmissão não está mais disponível.', 'error')
    jest.mocked(showToast).mockClear()
    const left = watchLive({ ...JOIN, target: { kind: 'watch', callId: 'c1' } }, jest.fn())
    useCallSessionStore.getState().reset()
    await left
    expect(showToast).not.toHaveBeenCalled()
  })
})
