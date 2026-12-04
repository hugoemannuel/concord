import { act, renderHook } from '@testing-library/react-native'
import { useSearchStore } from '../store/searchStore'
import { useSearchJump } from './useSearchJump'

describe('useSearchJump', () => {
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
})
