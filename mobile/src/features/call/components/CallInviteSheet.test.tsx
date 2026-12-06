import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { sendCallInvites } from '../api/callInvites'
import { useParticipantsStore } from '../store/participantsStore'
import { CallInviteSheet } from './CallInviteSheet'

jest.mock('expo-secure-store')
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/callInvites', () => ({ sendCallInvites: jest.fn() }))

describe('CallInviteSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useAuthStore.setState({ ...useAuthStore.getInitialState(), user: { id: 'me', username: 'me', display_name: 'Eu', email: 'a@b.co' } })
    useFriendsStore.setState({ status: 'ready', friends: [{ id: 'f1', username: 'ana', display_name: 'Ana' }, { id: 'f2', username: 'caio', display_name: 'Caio' }] } as never)
    useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'me', username: 'me' }, { user_id: 'f1', username: 'ana' }, { user_id: 'm1', username: 'bia', display_name: 'Bia' }] }, load: jest.fn() } as never)
    useParticipantsStore.setState({ people: [{ id: 'f2', username: 'caio', display_name: 'Caio' }] } as never)
  })

  it('amigos e membros, sem quem já está na call; envia e mostra o resultado de cada um', async () => {
    jest.mocked(sendCallInvites).mockResolvedValue([
      { user_id: 'f1', status: 'sent' },
      { user_id: 'm1', status: 'busy' }
    ])
    await render(<CallInviteSheet callId="c1" serverId="s1" onClose={jest.fn()} />)
    expect(screen.queryByRole('checkbox', { name: 'Caio' })).toBeNull()
    expect(screen.getByText('Membros do servidor')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Ana' }))
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Bia' }))
    expect(screen.getByText('2 pessoas selecionadas')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar convites' }))
    await waitFor(() => expect(screen.getByText('1 de 2 convites enviados. Veja abaixo quem não pôde ser convidado.')).toBeOnTheScreen())
    expect(sendCallInvites).toHaveBeenCalledWith('c1', ['f1', 'm1'])
    expect(screen.getByText('Está em outra call')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Convidar mais gente' }))
    expect(screen.getByRole('button', { name: 'Enviar convites' })).toBeDisabled()
  })

  it('busca e selecionar todos', async () => {
    await render(<CallInviteSheet callId="c1" serverId="s1" onClose={jest.fn()} />)
    await fireEvent.press(screen.getAllByRole('button', { name: 'Selecionar todos' })[0])
    expect(screen.getByRole('checkbox', { name: 'Ana' })).toBeChecked()
    await fireEvent.changeText(screen.getByLabelText('Buscar amigo ou membro'), 'zzz')
    expect(screen.getByText('Ninguém encontrado.')).toBeOnTheScreen()
  })
})
