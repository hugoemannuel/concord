import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { showToast } from '../../../shared/store/toastStore'
import { markLeaving } from '../lib/leaving'
import { useGroupDmLive, useRemovedFromGroup } from './useGroupDmLive'

const mockListeners = new Set<(e: WsEvent) => void>()
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: (e: WsEvent) => void) => (mockListeners.add(l), () => mockListeners.delete(l)) }))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))

const emit = (type: string, id = 'g1') => act(() => mockListeners.forEach((l) => l({ type, payload: { conversation_id: id } })))
const load = jest.fn(() => Promise.resolve())

beforeEach(() => {
  jest.clearAllMocks()
  mockListeners.clear()
  useConversationsStore.setState({ load })
  useAuthStore.setState({ status: 'signedIn' })
})

describe('useGroupDmLive', () => {
  it('grupo criado, renomeado ou saída de alguém: relê a lista de conversas', async () => {
    await renderHook(() => useGroupDmLive())
    await emit('conversation:create')
    await emit('conversation:update')
    await emit('conversation:remove')
    expect(load).toHaveBeenCalledTimes(3)
  })

  it('conversa lida em outro aparelho: zera a não lida sem reler a lista', async () => {
    useConversationsStore.setState({ conversations: [{ id: 'g1', unread_count: 4 }, { id: 'g2', unread_count: 1 }] as never })
    await renderHook(() => useGroupDmLive())
    await emit('conversation:read')
    expect(useConversationsStore.getState().conversations.map((c) => c.unread_count)).toEqual([0, 1])
    expect(load).not.toHaveBeenCalled()
  })
})

describe('useRemovedFromGroup', () => {
  it('me removeram do grupo aberto: avisa e volta', async () => {
    const onRemoved = jest.fn()
    await renderHook(() => useRemovedFromGroup('g1', true, onRemoved))
    await emit('conversation:remove', 'outro')
    expect(onRemoved).not.toHaveBeenCalled()
    await emit('conversation:remove')
    expect(showToast).toHaveBeenCalledWith('Você foi removido do grupo.')
    expect(onRemoved).toHaveBeenCalledTimes(1)
  })

  it('eu mesmo saí: o "Sair do grupo" já volta, sem aviso', async () => {
    const onRemoved = jest.fn()
    await renderHook(() => useRemovedFromGroup('g1', true, onRemoved))
    markLeaving('g1')
    await emit('conversation:remove')
    expect(onRemoved).not.toHaveBeenCalled()
    expect(showToast).not.toHaveBeenCalled()
  })
})
