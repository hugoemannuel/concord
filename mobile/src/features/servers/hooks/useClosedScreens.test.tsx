import { act, renderHook } from '@testing-library/react-native'
import { useSelectedServerStore } from '../store/selectedServerStore'
import { useServersStore } from '../store/serversStore'
import { useClosedScreens } from './useClosedScreens'

let mockParams: Record<string, string> = {}
const mockDismissTo = jest.fn()
const mockRouter = { dismissTo: mockDismissTo }
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useGlobalSearchParams: () => mockParams }))

const AT = '2026-12-28T15:00:00Z'
const channels = (...ids: string[]) => ids.map((id) => ({ id })) as never
const setChannels = (s1: never) => act(async () => useServersStore.setState((s) => ({ channelsByServer: { ...s.channelsByServer, s1 } })))

beforeEach(() => {
  jest.clearAllMocks()
  mockParams = {}
  useSelectedServerStore.setState({ serverId: 's2', chosen: true })
  useServersStore.setState({ servers: [{ id: 's1' }, { id: 's2' }], channelsByServer: { s1: channels('c1', 'c2') } } as never)
})

describe('useClosedScreens', () => {
  // Regressão: quem estava no canal apagado ficava num chat vazio, com o campo de escrever.
  it('o canal da tela foi apagado: volta à lista de canais do servidor dele', async () => {
    mockParams = { channelId: 'c1', serverId: 's1' }
    await renderHook(() => useClosedScreens())
    expect(mockDismissTo).not.toHaveBeenCalled()
    await setChannels(channels('c2'))
    expect(mockDismissTo).toHaveBeenCalledWith('/')
    expect(useSelectedServerStore.getState().serverId).toBe('s1')
  })

  it('leva junto o tópico dele, aberto em tela cheia', async () => {
    mockParams = { topicId: 't1', parentId: 'c1', serverId: '' }
    await renderHook(() => useClosedScreens())
    await setChannels(channels('c2'))
    expect(mockDismissTo).toHaveBeenCalledWith('/')
    expect(useSelectedServerStore.getState().serverId).toBe('s1')
  })

  it('com outra tela por cima, espera a pessoa voltar para o canal', async () => {
    mockParams = { conversationId: 'd1' }
    const { rerender } = await renderHook(() => useClosedScreens())
    await setChannels(channels('c2'))
    expect(mockDismissTo).not.toHaveBeenCalled()
    mockParams = { channelId: 'c1', serverId: 's1' }
    await rerender(undefined)
    expect(mockDismissTo).toHaveBeenCalledTimes(1)
  })

  it('outro canal apagado, ou canal que a lista ainda não conhece: fica', async () => {
    mockParams = { channelId: 'novo', serverId: 's1' }
    await renderHook(() => useClosedScreens())
    await setChannels(channels('c1'))
    expect(mockDismissTo).not.toHaveBeenCalled()
  })

  it('servidor suspenso com uma tela dele aberta: mostra o servidor no início, na hora', async () => {
    mockParams = { channelId: 'c1', serverId: 's1' }
    await renderHook(() => useClosedScreens())
    await act(async () => useServersStore.getState().replaceServer({ id: 's1', name: 'Clube', owner_id: 'u', suspended_at: AT }))
    expect(mockDismissTo).toHaveBeenCalledWith('/')
    expect(useSelectedServerStore.getState().serverId).toBe('s1')
  })

  it('aberta depois (uma notificação antiga): também', async () => {
    useServersStore.setState({ servers: [{ id: 's1', suspended_at: AT }] } as never)
    mockParams = { serverId: 's1', secao: 'cargos' }
    await renderHook(() => useClosedScreens())
    expect(mockDismissTo).toHaveBeenCalledWith('/')
  })
})
