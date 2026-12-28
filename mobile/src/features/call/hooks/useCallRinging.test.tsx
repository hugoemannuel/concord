import { renderHook } from '@testing-library/react-native'
import { act } from 'react'
import { Vibration } from 'react-native'
import { useCallSessionStore } from '../store/callSessionStore'
import { useIncomingCallStore } from '../store/incomingCallStore'
import { playSound, stopSound } from '../lib/sounds/soundPlayer'
import { useCallRinging } from './useCallRinging'

jest.mock('../lib/sounds/soundPlayer', () => ({ playSound: jest.fn(), stopSound: jest.fn() }))

const ana = { id: 'u1', username: 'ana', display_name: 'Ana' }
const session = () => useCallSessionStore.getState()
const ring = () => act(async () => useIncomingCallStore.getState().ring({ callId: 'c1', conversationId: 'cv', initiator: ana }))
const pass = (ms: number) => act(async () => jest.advanceTimersByTime(ms))

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
  jest.spyOn(Vibration, 'cancel').mockImplementation(() => {})
  session().reset()
  useIncomingCallStore.getState().clear()
})
afterEach(() => jest.useRealTimers())

// Regressão: com o app aberto, a chamada recebida não tocava nem vibrava.
describe('useCallRinging', () => {
  it('chamada recebida: toca repetindo e vibra até ela acabar', async () => {
    await renderHook(() => useCallRinging())
    await ring()
    expect(playSound).toHaveBeenCalledWith('ring')
    expect(Vibration.vibrate).toHaveBeenCalledWith(expect.any(Array), true)
    await pass(4000)
    expect(playSound).toHaveBeenCalledTimes(3)

    await act(async () => useIncomingCallStore.getState().clear())
    expect(stopSound).toHaveBeenCalledWith('ring')
    expect(Vibration.cancel).toHaveBeenCalled()
    await pass(10_000)
    expect(playSound).toHaveBeenCalledTimes(3)
  })

  it('ligando para alguém: som de chamando sem vibrar, até atenderem', async () => {
    await renderHook(() => useCallRinging())
    await act(async () => session().begin({ callId: '', kind: 'dm', phase: 'outgoing', name: 'Ana' }))
    await act(async () => session().setCallId('c1'))
    expect(playSound).toHaveBeenCalledTimes(1)
    expect(Vibration.vibrate).not.toHaveBeenCalled()
    await act(async () => session().setPhase('connecting'))
    expect(stopSound).toHaveBeenCalledWith('ring')
    await pass(10_000)
    expect(playSound).toHaveBeenCalledTimes(1)
  })

  it('sem chamada nenhuma: silêncio, e nada de parar o que não tocou', async () => {
    await renderHook(() => useCallRinging())
    await pass(10_000)
    expect(playSound).not.toHaveBeenCalled()
    expect(stopSound).not.toHaveBeenCalled()
  })
})
