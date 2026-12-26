import { beforeEach, describe, expect, it, vi } from 'vitest'
import { INITIAL_WS_STATUS } from '../../../shared/lib/wsStatus'
import { useConnectionStore } from '../../../shared/store/connectionStore'

// Voltar o foco e trocar de tela não relêem as três listas à toa: o WebSocket
// avisa cada mudança. O que muda de verdade (evento, ação) relê sempre.

const listFriends = vi.fn()
const listPending = vi.fn()
const listBlocked = vi.fn()
vi.mock('../api/friends', () => ({
  listFriends: () => listFriends(),
  listPending: () => listPending(),
  listBlocked: () => listBlocked(),
  sendFriendRequest: vi.fn(async () => ({ result: 'requested' })),
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  cancelFriendRequest: vi.fn(),
  removeFriend: vi.fn(),
  blockUser: vi.fn(),
  unblockUser: vi.fn()
}))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ accessToken: 't' }) }
}))

const { useFriendStore } = await import('./friendStore')
const store = (): ReturnType<typeof useFriendStore.getState> => useFriendStore.getState()
const requests = (): number =>
  listFriends.mock.calls.length + listPending.mock.calls.length + listBlocked.mock.calls.length

const wsOpen = (openedAt: number | null): void =>
  useConnectionStore.setState({
    ws: { ...INITIAL_WS_STATUS, phase: openedAt === null ? 'lost' : 'open', openedAt }
  })

beforeEach(() => {
  for (const list of [listFriends, listPending, listBlocked]) {
    list.mockReset()
    list.mockResolvedValue([])
  }
  vi.spyOn(console, 'error').mockImplementation(() => {})
  wsOpen(Date.now() - 1000)
  store().reset()
})

describe('friendStore.refresh', () => {
  it('duas telas abrindo juntas: um pedido por lista', async () => {
    await Promise.all([store().refresh(), store().refresh()])
    expect(requests()).toBe(3)
    expect(store().loaded).toBe(true)
  })

  it('de novo logo depois, com a conexão aberta: nenhum pedido', async () => {
    await store().refresh()
    await store().refresh()
    expect(requests()).toBe(3)
  })

  it('com a conexão fora do ar, relê', async () => {
    await store().refresh()
    wsOpen(null)
    await store().refresh()
    expect(requests()).toBe(6)
  })

  it('uma das listas falhou: a próxima volta tenta de novo', async () => {
    listPending.mockRejectedValueOnce(new Error('x'))
    await store().refresh()
    await store().refresh()
    expect(requests()).toBe(6)
  })

  it('evento de amizade e ação relêem mesmo com a lista recente', async () => {
    await store().refresh()
    await store().loadAll()
    expect(requests()).toBe(6)
    await store().sendRequest('bia')
    expect(requests()).toBe(9)
  })

  it('sair da conta: a conta seguinte carrega do zero', async () => {
    await store().refresh()
    store().reset()
    await store().refresh()
    expect(requests()).toBe(6)
  })
})
