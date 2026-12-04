import { act, renderHook } from '@testing-library/react-native'
import type { Message } from '../../chat/api/messages'
import { useHideExpired } from './useHideExpired'

const msg = (id: string, expires_at?: string): Message => ({ id, expires_at }) as Message

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(new Date('2026-11-12T12:00:00Z'))
})
afterEach(() => jest.useRealTimers())

describe('useHideExpired', () => {
  it('a mensagem some quando o relógio passa do prazo', async () => {
    const list = [msg('a'), msg('b', '2026-11-12T12:00:45Z')]
    const { result } = await renderHook(() => useHideExpired(list))
    expect(result.current.map((m) => m.id)).toEqual(['a', 'b'])
    await act(async () => jest.advanceTimersByTime(30_000))
    expect(result.current.map((m) => m.id)).toEqual(['a', 'b'])
    await act(async () => jest.advanceTimersByTime(30_000))
    expect(result.current.map((m) => m.id)).toEqual(['a'])
  })

  it('sem vencidas devolve o mesmo array', async () => {
    const list = [msg('a')]
    const { result } = await renderHook(() => useHideExpired(list))
    expect(result.current).toBe(list)
  })
})
