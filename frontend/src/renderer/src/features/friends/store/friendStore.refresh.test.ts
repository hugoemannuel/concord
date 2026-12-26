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

// O node dos testes não tem window: uma de mentira, com o evento focus de verdade.
const fakeWindow = new EventTarget()
vi.stubGlobal('window', fakeWindow)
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

describe('voltar para a janela (evento focus)', () => {
  const focus = async (): Promise<void> => {
    fakeWindow.dispatchEvent(new Event('focus'))
    await vi.waitFor(() => expect(store().loaded).toBe(true))
  }

  it('listas recentes: nenhum pedido, por mais que a pessoa troque de janela', async () => {
    await focus()
    await focus()
    await focus()
    expect(requests()).toBe(3)
  })

  it('conexão fora do ar: relê', async () => {
    await focus()
    wsOpen(null)
    await focus()
    expect(requests()).toBe(6)
  })
})

describe('ação no meio de uma leitura', () => {
  const ana = { id: 'ana', username: 'ana', display_name: 'Ana' }

  it.each([
    ['remover', () => store().remove('ana')],
    ['aceitar', () => store().accept('ana')],
    ['recusar', () => store().decline('ana')],
    ['cancelar', () => store().cancel('ana')]
  ])('%s: relê depois da que saiu antes', async (_, act) => {
    let answer: (list: unknown) => void = () => {}
    listFriends.mockReturnValueOnce(new Promise((r) => (answer = r)))
    const old = store().loadAll()
    await act()
    answer([ana])
    await old
    await vi.waitFor(() => expect(store().friends).toEqual([]))
    expect(listBlocked).toHaveBeenCalledTimes(2)
  })
})

describe('updatePerson (user:update de alguém das listas)', () => {
  const row = { username: 'ana', display_name: 'Ana', status_text: 'antigo' }
  const look = { username: 'aninha', display_name: 'Ana Nova', status_text: 'novo', avatar_decoration_url: null }

  beforeEach(async () => {
    listFriends.mockResolvedValue([{ id: 'ana', ...row }, { id: 'bia', username: 'bia' }])
    listPending.mockResolvedValue([{ user_id: 'ana', direction: 'incoming', ...row }])
    listBlocked.mockResolvedValue([{ id: 'ana', avatar_decoration_url: '/d', ...row }])
    await store().refresh()
  })

  it('muda a linha em amigos, pendentes e bloqueados, sem pedido novo', () => {
    store().updatePerson('ana', look)
    expect(store().friends).toEqual([{ id: 'ana', ...look }, { id: 'bia', username: 'bia' }])
    expect(store().pending).toEqual([{ user_id: 'ana', direction: 'incoming', ...look }])
    expect(store().blocked).toEqual([{ id: 'ana', ...look }])
    expect(requests()).toBe(3)
  })

  it('quem não está em lista nenhuma: nada muda', () => {
    const before = store().friends
    store().updatePerson('caio', look)
    expect(store().friends).toBe(before)
    expect(requests()).toBe(3)
  })

  it('o @ veio vazio (só tenho um pedido com a pessoa): fica o que havia e relê', async () => {
    store().updatePerson('ana', { ...look, username: '' })
    expect(store().pending[0]).toMatchObject({ username: 'ana', display_name: 'Ana Nova' })
    await vi.waitFor(() => expect(requests()).toBe(6))
  })

  it('na primeira carga, com as listas ainda vazias: relê depois dela', async () => {
    store().reset()
    const first = store().refresh()
    store().updatePerson('ana', look)
    await first
    await vi.waitFor(() => expect(requests()).toBe(9))
  })

  it('no meio de uma leitura: relê depois, senão a resposta velha desfaz a mudança', async () => {
    void store().loadAll()
    store().updatePerson('ana', look)
    await vi.waitFor(() => expect(requests()).toBe(9))
  })
})
