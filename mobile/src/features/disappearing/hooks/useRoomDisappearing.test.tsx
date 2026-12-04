import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useServersStore } from '../../servers/store/serversStore'
import { useRoomDisappearing } from './useRoomDisappearing'

let wsHandler: ((e: WsEvent) => void) | null = null
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn((l: (e: WsEvent) => void) => ((wsHandler = l), () => {})) }))

const load = jest.fn().mockResolvedValue(undefined)
beforeEach(() => {
  load.mockClear()
  useConversationsStore.setState({ conversations: [{ id: 'd1', disappearing_seconds: 86400 } as never], load })
  useServersStore.setState({ channelsByServer: { s1: [{ id: 'c1', disappearing_seconds: 604800 } as never] } })
})

describe('useRoomDisappearing', () => {
  it('prazo da conversa e do canal', async () => {
    expect((await renderHook(() => useRoomDisappearing('conversation:d1'))).result.current).toBe(86400)
    expect((await renderHook(() => useRoomDisappearing('channel:c1', 's1'))).result.current).toBe(604800)
    expect((await renderHook(() => useRoomDisappearing('channel:outro', 's1'))).result.current).toBeNull()
  })

  it('conversation:update desta conversa relê a lista; de outra, não', async () => {
    await renderHook(() => useRoomDisappearing('conversation:d1'))
    await act(async () => wsHandler?.({ type: 'conversation:update', payload: { conversation_id: 'outra' } }))
    expect(load).not.toHaveBeenCalled()
    await act(async () => wsHandler?.({ type: 'conversation:update', payload: { conversation_id: 'd1' } }))
    expect(load).toHaveBeenCalledTimes(1)
  })
})
