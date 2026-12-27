import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { getProfile } from '../api/users'
import { useProfileCardStore } from '../store/profileCardStore'
import { ProfileScreen } from './ProfileScreen'

jest.mock('expo-secure-store')
jest.mock('../api/users')
jest.mock('../../friends/api/friends', () => ({
  listFriends: jest.fn().mockResolvedValue([]),
  listPending: jest.fn().mockResolvedValue([]),
  listBlocked: jest.fn().mockResolvedValue([]),
  getRelationship: jest.fn().mockResolvedValue({ type: 'none', mutual_friends: [], mutual_servers: [] })
}))

const nav = { onOpenConversation: jest.fn(), onCalling: jest.fn() }

const getProfileMock = jest.mocked(getProfile)

describe('ProfileScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useAuthStore.setState(useAuthStore.getInitialState(), true)
    useProfileCardStore.getState().reset()
  })

  it('carregando: indicador e botão Voltar', async () => {
    getProfileMock.mockReturnValue(new Promise(() => {}))
    const onBack = jest.fn()
    await render(<ProfileScreen userId="u2" onBack={onBack} {...nav} />)
    expect(screen.getByTestId('profile-loading')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(onBack).toHaveBeenCalled()
  })

  it('pronto: mostra o cartão da pessoa', async () => {
    getProfileMock.mockResolvedValue({ id: 'u2', username: 'ana', display_name: 'Ana', bio: 'oi' })
    await render(<ProfileScreen userId="u2" onBack={jest.fn()} {...nav} />)
    expect(await screen.findByText(/^ana/)).toBeOnTheScreen()
    expect(screen.getByText('oi')).toBeOnTheScreen()
  })

  // Review Focus 1: perfil que não existe.
  it('404: mensagem de erro, Voltar e tentar de novo, sem travar', async () => {
    getProfileMock.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 404 }))
    getProfileMock.mockResolvedValueOnce({ id: 'u9', username: 'zed', display_name: 'Zed' })
    const onBack = jest.fn()
    await render(<ProfileScreen userId="u9" onBack={onBack} {...nav} />)
    expect(await screen.findByText('Não foi possível abrir esse perfil.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(screen.getByText(/^zed/)).toBeOnTheScreen())
    expect(screen.queryByText('Não foi possível abrir esse perfil.')).toBeNull()
  })

  it('o próprio perfil abre na hora, da sessão', async () => {
    useAuthStore.setState({ user: { id: 'u1', username: 'eu', display_name: 'Eu', email: 'e@x.co' } })
    await render(<ProfileScreen userId="u1" onBack={jest.fn()} {...nav} />)
    expect(screen.getByText(/^eu/)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Adicionar uma nota' })).toBeOnTheScreen()
    expect(getProfileMock).not.toHaveBeenCalled()
    expect(screen.queryByRole('tab', { name: /Servidores em comum/ })).toBeNull()
  })

  it('mostra abas de servidores e amigos em comum e navega ao tocar', async () => {
    const { getRelationship } = jest.requireMock('../../friends/api/friends')
    getRelationship.mockResolvedValueOnce({
      type: 'friend',
      mutual_servers: [{ id: 's1', name: 'BH RX', icon_url: null }],
      mutual_friends: [{ id: 'u3', username: 'bia', display_name: 'Bia', avatar_url: null }]
    })
    getProfileMock.mockResolvedValue({ id: 'u2', username: 'ana', display_name: 'Ana' })
    const onOpenServer = jest.fn()
    const onOpenProfile = jest.fn()
    await render(
      <ProfileScreen
        userId="u2"
        onBack={jest.fn()}
        onOpenServer={onOpenServer}
        onOpenProfile={onOpenProfile}
        {...nav}
      />
    )
    const serversTab = await screen.findByRole('tab', { name: 'Servidores em comum (1)' })
    await fireEvent.press(serversTab)
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir servidor BH RX' }))
    expect(onOpenServer).toHaveBeenCalledWith('s1')

    await fireEvent.press(screen.getByRole('tab', { name: 'Amigos em comum (1)' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Ver perfil de Bia' }))
    expect(onOpenProfile).toHaveBeenCalledWith('u3')
  })
})
