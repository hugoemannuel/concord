import { act, renderHook } from '@testing-library/react-native'
import { AppState } from 'react-native'

const mockFocused = jest.fn(() => true)
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused() }))
const { useScreenSeen } = jest.requireActual<typeof import('./useScreenSeen')>('./useScreenSeen')

describe('useScreenSeen', () => {
  let change: (state: string) => void = () => {}
  beforeEach(() => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => ((change = listener as typeof change), { remove: jest.fn() }) as never)
  })
  afterEach(() => jest.restoreAllMocks())

  it('só vale com a tela na frente e o app aberto', async () => {
    const { result, rerender } = await renderHook(() => useScreenSeen())
    expect(result.current).toBe(true)
    await act(async () => change('background'))
    expect(result.current).toBe(false)
    await act(async () => change('active'))
    mockFocused.mockReturnValue(false)
    await rerender({})
    expect(result.current).toBe(false)
  })
})
