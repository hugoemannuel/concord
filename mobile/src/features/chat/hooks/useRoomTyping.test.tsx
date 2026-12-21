import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { TYPING_TTL_MS } from '../lib/typing'
import { useRoomTyping } from './useRoomTyping'

let wsHandler: ((e: WsEvent) => void) | null = null
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: jest.fn((l: (e: WsEvent) => void) => ((wsHandler = l), () => {}))
}))
const emit = (e: WsEvent) => act(async () => wsHandler?.(e))
const typing = (room: string, user_id: string, display_name: string): WsEvent => ({ type: 'typing', payload: { room, user_id, display_name } })

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

describe('useRoomTyping', () => {
  it('mostra quem digita nesta sala (não eu, não outra sala), pelo apelido quando tem', async () => {
    const { result } = await renderHook(() => useRoomTyping('channel:c1', 'eu', (id) => (id === 'a' ? 'Aninha' : undefined)))
    await emit(typing('channel:c1', 'a', 'Ana'))
    await emit(typing('channel:c1', 'b', 'Bia'))
    await emit(typing('channel:c1', 'eu', 'Eu'))
    await emit(typing('channel:c2', 'c', 'Caio'))
    expect(result.current.names).toEqual(['Aninha', 'Bia'])
  })

  it('traz o estilo de quem digita sozinho; com mais gente vale o comum', async () => {
    const { result } = await renderHook(() => useRoomTyping('channel:c1', 'eu'))
    const ana = typing('channel:c1', 'a', 'Ana')
    await emit({ ...ana, payload: { ...(ana.payload as object), style: { animation: 'cafe', phrase: 'já vai' } } })
    expect(result.current.style).toEqual({ animation: 'cafe', phrase: 'já vai' })
    await emit(typing('channel:c1', 'b', 'Bia'))
    expect(result.current.style).toBeUndefined()
  })

  it('para ao receber typing:stop, a mensagem da pessoa ou depois de 5 s sem aviso', async () => {
    const { result } = await renderHook(() => useRoomTyping('conversation:d1', 'eu'))
    await emit(typing('conversation:d1', 'a', 'Ana'))
    await emit(typing('conversation:d1', 'b', 'Bia'))
    await emit({ type: 'typing:stop', payload: { room: 'conversation:d1', user_id: 'a' } })
    expect(result.current.names).toEqual(['Bia'])
    await emit({ type: 'message:create', payload: { message: { conversation_id: 'd1', author_id: 'b' } } })
    expect(result.current.names).toEqual([])
    await emit(typing('conversation:d1', 'c', 'Caio'))
    await act(async () => jest.advanceTimersByTime(TYPING_TTL_MS + 10))
    expect(result.current.names).toEqual([])
  })
})
