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

const navigate = vi.fn()
vi.mock('../../../app/router', () => ({ default: { navigate: (p: string) => navigate(p) } }))

const addToast = vi.fn()
vi.mock('../../../shared/store/toastStore', () => ({ useToastStore: { getState: () => ({ addToast }) } }))

import { matchPath } from './matches'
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

  it('salinhas:notice vira aviso com "Ver partida", que abre a partida', () => {
    startSalinhasEvents()
    const emit = handlers[handlers.length - 1]
    emit({ type: 'salinhas:notice', payload: { match_id: 'm1', text: 'Caio entrou no time de Toca.' } })
    emit({ type: 'salinhas:notice', payload: {} })
    expect(addToast).toHaveBeenCalledTimes(1)
    const [text, type, , action] = addToast.mock.calls[0]
    expect(text).toBe('Caio entrou no time de Toca.')
    expect(type).toBe('info')
    expect(action.label).toBe('Ver partida')
    action.run()
    expect(navigate).toHaveBeenCalledWith(matchPath('m1'))
  })
})
