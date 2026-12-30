import { act, renderHook } from '@testing-library/react-native'
import { DOUBLE_PRESS_MS, useDoublePress } from './useDoublePress'

describe('useDoublePress', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('dois toques seguidos: só o duplo', async () => {
    const single = jest.fn()
    const double = jest.fn()
    const { result } = await renderHook(() => useDoublePress(single, double))
    result.current?.()
    result.current?.()
    await act(async () => jest.advanceTimersByTime(DOUBLE_PRESS_MS))
    expect(double).toHaveBeenCalledTimes(1)
    expect(single).not.toHaveBeenCalled()
  })

  it('um toque: o simples, depois da espera', async () => {
    const single = jest.fn()
    const double = jest.fn()
    const { result } = await renderHook(() => useDoublePress(single, double))
    result.current?.()
    expect(single).not.toHaveBeenCalled()
    await act(async () => jest.advanceTimersByTime(DOUBLE_PRESS_MS))
    expect(single).toHaveBeenCalledTimes(1)
    expect(double).not.toHaveBeenCalled()
  })

  it('sem o duplo, o simples sai na hora; sem nenhum, não há toque', async () => {
    const single = jest.fn()
    const one = await renderHook(() => useDoublePress(single, undefined))
    one.result.current?.()
    expect(single).toHaveBeenCalledTimes(1)
    const none = await renderHook(() => useDoublePress(undefined, undefined))
    expect(none.result.current).toBeUndefined()
  })

  it('saiu da tela no meio da espera: o simples não acontece', async () => {
    const single = jest.fn()
    const { result, unmount } = await renderHook(() => useDoublePress(single, jest.fn()))
    result.current?.()
    await unmount()
    jest.advanceTimersByTime(DOUBLE_PRESS_MS)
    expect(single).not.toHaveBeenCalled()
  })
})
