import { act, renderHook } from '@testing-library/react-native'
import { useActiveRoomStore } from '../store/activeRoomStore'
import { useUnreadStore } from '../store/unreadStore'
import { useActiveRoom } from './useActiveRoom'

beforeEach(() => {
  useActiveRoomStore.getState().reset()
  useUnreadStore.getState().reset()
})

describe('useActiveRoom', () => {
  it('mensagens que chegaram no canal com o tópico na frente zeram ao voltar', async () => {
    await renderHook(() => useActiveRoom('channel', 'c1', 's1'))
    const topico = await renderHook(() => useActiveRoom('channel', 't1', 's1'))
    await act(async () => useUnreadStore.getState().add('c1', 's1'))
    expect(useUnreadStore.getState().byServer.s1).toBe(1)
    await topico.unmount()
    expect(useActiveRoomStore.getState().active).toEqual({ kind: 'channel', id: 'c1' })
    expect(useUnreadStore.getState().byServer.s1).toBeUndefined()
  })
})
