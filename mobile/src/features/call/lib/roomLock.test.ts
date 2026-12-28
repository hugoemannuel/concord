import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { useCallLockAccessStore } from '../store/callLockAccessStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { handleCallEvent } from './callEvents'
import { toggleRoomLock } from './roomLock'
import { playSound } from './sounds/soundPlayer'

jest.mock('./sounds/soundPlayer', () => ({ playSound: jest.fn(), stopSound: jest.fn() }))

const locked = () => useCallLockAccessStore.getState().locked
const lock = (callId: string, on: boolean) => handleCallEvent({ type: 'call:lock', payload: { call_id: callId, locked: on } } as never, 'me')

beforeEach(() => {
  jest.clearAllMocks()
  useCallLockAccessStore.getState().clear()
  useVoiceControlsStore.setState({ muted: false, deafened: false })
  useCallSessionStore.getState().reset()
  useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', channelId: 'v1', name: 'Geral' })
})

describe('sala trancada', () => {
  it('o aviso do servidor muda o cadeado e toca o som, uma vez só', () => {
    lock('c1', true)
    lock('c1', true)
    expect(locked()).toBe(true)
    lock('c1', false)
    expect(locked()).toBe(false)
    expect((playSound as jest.Mock).mock.calls).toEqual([['lock'], ['unlock']])
  })

  it('de outra chamada não vale; mudo ou ensurdecido muda sem som', () => {
    lock('outra', true)
    expect(locked()).toBe(false)
    useVoiceControlsStore.setState({ muted: true })
    lock('c1', true)
    expect(locked()).toBe(true)
    expect(playSound).not.toHaveBeenCalled()
  })

  it('o botão pede o contrário do que está; fora de um canal não pede nada', () => {
    const send = jest.fn()
    toggleRoomLock(send)
    expect(send).toHaveBeenCalledWith('call:lock', { call_id: 'c1', locked: true })
    lock('c1', true)
    toggleRoomLock(send)
    expect(send).toHaveBeenLastCalledWith('call:lock', { call_id: 'c1', locked: false })
    useCallSessionStore.getState().reset()
    useCallSessionStore.getState().begin({ callId: 'd1', kind: 'dm', phase: 'active', name: 'Ana' })
    toggleRoomLock(send)
    expect(send).toHaveBeenCalledTimes(2)
  })
})
