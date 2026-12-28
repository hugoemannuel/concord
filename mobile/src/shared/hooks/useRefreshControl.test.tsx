import { act, renderHook } from '@testing-library/react-native'
import { useRefreshControl } from './useRefreshControl'

describe('useRefreshControl', () => {
  it('gira enquanto atualiza e para mesmo se der erro', async () => {
    let fail: (err: Error) => void = () => {}
    const { result } = await renderHook(() => useRefreshControl(() => new Promise((_, reject) => (fail = reject))))
    await act(async () => result.current.props.onRefresh?.())
    expect(result.current.props.refreshing).toBe(true)
    await act(async () => fail(new Error('rede')))
    expect(result.current.props.refreshing).toBe(false)
  })
})
