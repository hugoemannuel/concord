
const mockHandlers: Array<(e: { type: string; payload?: unknown }) => void> = []
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: (fn: (e: { type: string; payload?: unknown }) => void) => {
    mockHandlers.push(fn)
    return () => {}
  }
}))

const mockChanged = jest.fn()
jest.mock('../store/salinhasStore', () => ({ useSalinhasStore: { getState: () => ({ changed: mockChanged }) } }))

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ router: { push: (to: unknown) => mockPush(to) } }))

import { useToastStore } from '../../../shared/store/toastStore'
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

  it('salinhas:notice vira aviso com "Ver partida", que abre a partida; sem texto, nada', () => {
    startSalinhasEvents()
    const emit = mockHandlers[mockHandlers.length - 1]
    emit({ type: 'salinhas:notice', payload: {} })
    expect(useToastStore.getState().current).toBeNull()
    emit({ type: 'salinhas:notice', payload: { match_id: 'm1', text: 'Caio entrou no time de Toca.' } })
    const toast = useToastStore.getState().current
    expect(toast?.text).toBe('Caio entrou no time de Toca.')
    expect(toast?.action?.label).toBe('Ver partida')
    toast?.action?.run()
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/salinhas/[id]', params: { id: 'm1' } })
  })
})
