import { act, renderHook } from '@testing-library/react-native'
import { AppState } from 'react-native'
import { getMe } from '../api/auth'
import { useAuthStore, type User } from '../store/authStore'
import { useCurrentUser } from './useCurrentUser'

const mockReconnect: { listener: (() => void) | null; connected: boolean } = { listener: null, connected: false }
jest.mock('expo-secure-store')
jest.mock('../api/auth', () => ({ getMe: jest.fn() }))
jest.mock('../../../shared/api/realtime', () => ({
  onRealtimeReconnect: (l: () => void) => {
    mockReconnect.listener = l
    return () => (mockReconnect.listener = null)
  },
  realtime: { isConnected: () => mockReconnect.connected }
}))

const ME: User = { id: 'u1', username: 'eu', display_name: 'Eu', email: 'e@x.co', email_verified: false }

beforeEach(() => {
  jest.clearAllMocks()
  mockReconnect.connected = false
  useAuthStore.setState({ ...useAuthStore.getInitialState(), status: 'signedIn' }, true)
})

describe('useCurrentUser', () => {
  // Regressão: abrir sem internet deixava o app sem a conta (nome, foto, sala pessoal) até fechar e abrir de novo.
  it('abriu sem internet: a conta carrega quando a conexão volta', async () => {
    jest.mocked(getMe).mockRejectedValueOnce(new Error('sem rede')).mockResolvedValue(ME)
    await renderHook(() => useCurrentUser())
    expect(useAuthStore.getState().user).toBeNull()
    await act(async () => mockReconnect.listener?.())
    expect(useAuthStore.getState().user).toEqual(ME)
  })

  it('voltou ao app depois de confirmar o e-mail no navegador: relê a conta', async () => {
    jest.mocked(getMe).mockResolvedValue({ ...ME, email_verified: true })
    useAuthStore.setState({ user: ME })
    await renderHook(() => useCurrentUser())
    expect(getMe).not.toHaveBeenCalled()
    await act(async () => mockReconnect.listener?.())
    expect(useAuthStore.getState().user?.email_verified).toBe(true)
  })

  it('em chamada a conexão não fecha: a volta do app relê; fora dela, quem relê é a reconexão (um pedido só)', async () => {
    jest.mocked(getMe).mockResolvedValue(ME)
    useAuthStore.setState({ user: ME })
    const spy = jest.spyOn(AppState, 'addEventListener')
    await renderHook(() => useCurrentUser())
    const change = spy.mock.calls[0][1] as (state: string) => void
    await act(async () => change('active'))
    expect(getMe).not.toHaveBeenCalled()
    mockReconnect.connected = true
    await act(async () => change('active'))
    expect(getMe).toHaveBeenCalledTimes(1)
  })

  it('saiu da conta com o pedido no ar: não ressuscita a conta', async () => {
    let answer: (user: User) => void = () => {}
    jest.mocked(getMe).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    await renderHook(() => useCurrentUser())
    await act(async () => useAuthStore.setState({ status: 'signedOut', user: null }))
    await act(async () => answer(ME))
    expect(useAuthStore.getState().user).toBeNull()
  })
})
