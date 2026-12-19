import { beforeEach, describe, expect, it, vi } from 'vitest'

const handlers: Array<(e: { type: string; payload?: unknown }) => void> = []
vi.mock('../../../shared/api/ws', () => ({
  onWsEvent: (fn: (e: { type: string; payload?: unknown }) => void) => {
    handlers.push(fn)
    return () => {}
  }
}))

const changed = vi.fn()
vi.mock('../store/salinhasStore', () => ({ useSalinhasStore: { getState: () => ({ changed }) } }))

import { startSalinhasEvents } from './salinhasEvents'

describe('startSalinhasEvents', () => {
  beforeEach(() => changed.mockClear())

  it('repassa só salinhas:changed com id', () => {
    startSalinhasEvents()
    const emit = handlers[handlers.length - 1]
    emit({ type: 'salinhas:changed', payload: { id: 'm1' } })
    emit({ type: 'salinhas:changed', payload: {} })
    emit({ type: 'outro', payload: { id: 'm2' } })
    expect(changed).toHaveBeenCalledTimes(1)
    expect(changed).toHaveBeenCalledWith('m1')
  })
})
