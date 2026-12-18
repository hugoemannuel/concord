
const mockHandlers: Array<(e: { type: string; payload?: unknown }) => void> = []
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: (fn: (e: { type: string; payload?: unknown }) => void) => {
    mockHandlers.push(fn)
    return () => {}
  }
}))

const mockChanged = jest.fn()
jest.mock('../store/salinhasStore', () => ({ useSalinhasStore: { getState: () => ({ changed: mockChanged }) } }))

import { startSalinhasEvents } from './salinhasEvents'

describe('startSalinhasEvents', () => {
  beforeEach(() => mockChanged.mockClear())

  it('repassa só salinhas:changed com id', () => {
    startSalinhasEvents()
    const emit = mockHandlers[mockHandlers.length - 1]
    emit({ type: 'salinhas:changed', payload: { id: 'm1' } })
    emit({ type: 'salinhas:changed', payload: {} })
    emit({ type: 'outro', payload: { id: 'm2' } })
    expect(mockChanged).toHaveBeenCalledTimes(1)
    expect(mockChanged).toHaveBeenCalledWith('m1')
  })
})
