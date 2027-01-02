import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useCallSessionStore } from '../store/callSessionStore'
import { CallDock } from './CallDock'

const mockPush = jest.fn()
let mockPath = '/canal/c2'
const mockDismissTo = jest.fn()
let mockScreens: { name: string }[] = []
jest.mock('expo-router', () => ({
  usePathname: () => mockPath,
  useRouter: () => ({ push: mockPush, dismissTo: mockDismissTo }),
  useNavigationContainerRef: () => ({ current: { getRootState: () => ({ routes: mockScreens }) } })
}))
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn().mockResolvedValue(null), setItemAsync: jest.fn().mockResolvedValue(undefined) }))

const inCall = () => useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', name: 'Geral' })
const openCall = () => screen.queryByRole('button', { name: 'Abrir chamada em Geral' })

beforeEach(() => {
  jest.clearAllMocks()
  mockPath = '/canal/c2'
  mockScreens = [{ name: 'index' }, { name: 'canal/[channelId]' }]
  useCallSessionStore.getState().reset()
})

describe('CallDock: a barrinha da chamada nas outras telas (#1038)', () => {
  it('noutro chat mostra a chamada; tocar volta para ela e dá para sair', async () => {
    inCall()
    const onLeave = jest.fn()
    await render(<CallDock onLeave={onLeave} />)
    await fireEvent.press(openCall()!)
    expect(mockPush).toHaveBeenCalledWith('/chamada')
    await fireEvent.press(screen.getByRole('button', { name: 'Sair da chamada' }))
    expect(onLeave).toHaveBeenCalled()
  })

  it('no chat aberto pela chamada, volta para ela em vez de abrir outra por cima', async () => {
    mockScreens = [{ name: 'index' }, { name: 'chamada' }, { name: 'canal/[channelId]' }]
    inCall()
    await render(<CallDock onLeave={jest.fn()} />)
    await fireEvent.press(openCall()!)
    expect(mockDismissTo).toHaveBeenCalledWith('/chamada')
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('no início não aparece: ele já tem a barra dele', async () => {
    mockPath = '/'
    inCall()
    await render(<CallDock onLeave={jest.fn()} />)
    expect(openCall()).toBeNull()
  })

  it('sem chamada não ocupa lugar; a chamada acabou, some', async () => {
    const view = await render(<CallDock onLeave={jest.fn()} />)
    expect(view.toJSON()).toBeNull()
    await act(async () => inCall())
    expect(openCall()).toBeOnTheScreen()
    await act(async () => useCallSessionStore.getState().reset())
    expect(view.toJSON()).toBeNull()
  })
})
