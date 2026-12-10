import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import type { Message } from '../../chat/api/messages'
import { fetchInviteValid, openCallInvite } from '../api/callInvites'
import { callController } from '../lib/callRuntime'
import { useInviteValidityStore } from '../store/inviteValidityStore'
import { CallInviteCard } from './CallInviteCard'

jest.mock('expo-secure-store')
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('../api/callInvites', () => ({ fetchInviteValid: jest.fn(), openCallInvite: jest.fn() }))
jest.mock('../lib/callRuntime', () => ({ callController: { joinChannel: jest.fn().mockResolvedValue(undefined) } }))

const message = (author: string): Message =>
  ({
    id: 'm1',
    author_id: author,
    author: { id: author, username: 'ana', display_name: 'Ana' },
    content: 'convite',
    created_at: '2026-12-06T00:00:00Z',
    call_invite: { call_id: 'c1', channel_id: 'v1', server_id: 's1', server_name: 'Salinha', channel_name: 'Geral' }
  }) as Message

describe('CallInviteCard', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useInviteValidityStore.setState({ byKey: {} })
    useAuthStore.setState({ ...useAuthStore.getInitialState(), user: { id: 'me', username: 'me', display_name: 'Eu', email: 'a@b.co' } })
  })

  it('convidado: Abrir entra no canal de voz', async () => {
    jest.mocked(fetchInviteValid).mockResolvedValue(true)
    jest.mocked(openCallInvite).mockResolvedValue({ admitted: true })
    await render(<CallInviteCard message={message('u1')} />)
    expect(screen.getByText('Ana convidou você para a call')).toBeOnTheScreen()
    expect(screen.getByText('Salinha - Geral')).toBeOnTheScreen()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir' })).toBeEnabled())
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir' }))
    await waitFor(() => expect(callController.joinChannel).toHaveBeenCalledWith({ id: 'v1', name: 'Geral', serverId: 's1' }))
    expect(fetchInviteValid).toHaveBeenCalledWith('c1', 'invitee')
  })

  it('quem convidou: sem botão', async () => {
    jest.mocked(fetchInviteValid).mockResolvedValue(true)
    await render(<CallInviteCard message={message('me')} />)
    expect(screen.getByText('Você convidou para a call')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Abrir' })).toBeNull()
    expect(fetchInviteValid).toHaveBeenCalledWith('c1', 'inviter')
  })

  it('call acabada: Convite inválido', async () => {
    jest.mocked(fetchInviteValid).mockResolvedValue(false)
    await render(<CallInviteCard message={message('u1')} />)
    expect(await screen.findByText('Convite inválido')).toBeOnTheScreen()
  })

  it('mensagem sem convite: nada', async () => {
    await render(<CallInviteCard message={{ ...message('u1'), call_invite: null }} />)
    expect(screen.queryByText('Abrir')).toBeNull()
  })
})

describe('CallInviteCard: moldura (#482)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useInviteValidityStore.setState({ byKey: {} })
    useAuthStore.setState({ ...useAuthStore.getInitialState(), user: { id: 'me', username: 'me', display_name: 'Eu', email: 'a@b.co' } })
    jest.mocked(fetchInviteValid).mockResolvedValue(true)
  })

  it('o avatar de quem convidou mostra a moldura', async () => {
    const msg = message('u1')
    await render(<CallInviteCard message={{ ...msg, author: { ...msg.author!, avatar_decoration_url: '/api/profile-media/d' } }} />)
    expect(screen.getByTestId('avatar-decoration', { includeHiddenElements: true })).toBeTruthy()
    await waitFor(() => expect(fetchInviteValid).toHaveBeenCalled())
  })
})
