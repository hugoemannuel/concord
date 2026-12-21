import { act, renderHook } from '@testing-library/react-native'
import { useActiveRoomStore } from '../../chat/store/activeRoomStore'
import { useSearchStore } from '../store/searchStore'
import { useSearchJump } from './useSearchJump'

describe('useSearchJump', () => {
  beforeEach(() => {
    useActiveRoomStore.getState().reset()
    useActiveRoomStore.getState().enter({ kind: 'channel', id: 'c1' })
  })

  it('pula só na sala pedida e depois de carregar', async () => {
    const jumpTo = jest.fn()
    const view = await renderHook(({ ready }: { ready: boolean }) => useSearchJump('channel:c1', ready, jumpTo), { initialProps: { ready: false } })
    await act(async () => useSearchStore.getState().requestJump('channel:c2', 'x'))
    await act(async () => useSearchStore.getState().requestJump('channel:c1', 'm1'))
    expect(jumpTo).not.toHaveBeenCalled()
    await view.rerender({ ready: true })
    expect(jumpTo).toHaveBeenCalledWith('m1')
    expect(useSearchStore.getState().pendingJump).toBeNull()
  })

  it('coberto por um tópico, o canal não gasta o pulo: quem pula é a tela que abrir na frente', async () => {
    useActiveRoomStore.getState().enter({ kind: 'channel', id: 't1' })
    const below = jest.fn()
    const front = jest.fn()
    await renderHook(() => useSearchJump('channel:c1', true, below))
    await act(async () => useSearchStore.getState().requestJump('channel:c1', 'm1'))
    expect(below).not.toHaveBeenCalled()
    expect(useSearchStore.getState().pendingJump).not.toBeNull()
    await act(async () => useActiveRoomStore.getState().enter({ kind: 'channel', id: 'c1' }))
    await renderHook(() => useSearchJump('channel:c1', true, front))
    expect(below.mock.calls.length + front.mock.calls.length).toBe(1)
  })
})
