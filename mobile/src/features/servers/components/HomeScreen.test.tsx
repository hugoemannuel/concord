import { act, fireEvent, render as renderBare, screen, waitFor } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { listConversations } from '../../chat/api/conversations'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { listChannels, type Channel } from '../api/channels'
import { listServers, type Server } from '../api/servers'
import { useSelectedServerStore } from '../store/selectedServerStore'
import { useServersStore } from '../store/serversStore'
import { HomeScreen } from './HomeScreen'

/** O arrasto do trilho precisa da raiz dos gestos (no app ela está no layout). */
const render = (screenUi: ReactElement) => renderBare(screenUi, { wrapper: GestureHandlerRootView })

jest.mock('expo-secure-store')
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useIsFocused: () => true }))
jest.mock('../api/servers')
jest.mock('../api/channels')
jest.mock('../../chat/api/conversations', () => ({ listConversations: jest.fn().mockResolvedValue([]) }))
jest.mock('../../friends/api/friends', () => ({ listFriends: jest.fn().mockResolvedValue([]) }))
jest.mock('../../friends/api/presence', () => ({ fetchPresence: jest.fn().mockResolvedValue({}) }))
jest.mock('../../call/api/calls', () => ({ listServerCalls: jest.fn().mockResolvedValue([]) }))

const servers = jest.mocked(listServers)
const channels = jest.mocked(listChannels)
const srv = (id: string, name: string): Server => ({ id, name, owner_id: 'u' })
const ch = (id: string, name: string, serverId: string): Channel => ({
  id,
  server_id: serverId,
  name,
  type: 'text',
  created_by: 'u',
  created_at: '',
  updated_at: ''
})

describe('HomeScreen', () => {
  const onOpenChannel = jest.fn()
  const onOpenSettings = jest.fn()
  const onOpenConversation = jest.fn()
  const onOpenFriends = jest.fn()
  const onJoinVoice = jest.fn()
  const onOpenCall = jest.fn()
  const onLeaveCall = jest.fn()
  const setup = () =>
    render(
      <HomeScreen
        onOpenChannel={onOpenChannel}
        onOpenConversation={onOpenConversation}
        onOpenFriends={onOpenFriends}
        onJoinVoice={onJoinVoice}
        onOpenCall={onOpenCall}
        onLeaveCall={onLeaveCall}
        onOpenSettings={onOpenSettings}
      />
    )

  beforeEach(() => {
    jest.clearAllMocks()
    useCallSessionStore.getState().reset()
    useConversationsStore.setState(useConversationsStore.getInitialState(), true)
    useServersStore.setState(useServersStore.getInitialState(), true)
    useSelectedServerStore.setState(useSelectedServerStore.getInitialState(), true)
    servers.mockResolvedValue([srv('s1', 'BH RX'), srv('s2', 'Stations')])
    channels.mockImplementation(async (id) => (id === 's1' ? [ch('c1', 'geral', 's1')] : [ch('c2', 'avisos', 's2')]))
  })

  it('a foto do painel de baixo abre o perfil de quem está logado', async () => {
    useAuthStore.setState({ user: { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@b.co' } })
    const onOpenProfile = jest.fn()
    await render(
      <HomeScreen
        onOpenChannel={onOpenChannel}
        onOpenConversation={onOpenConversation}
        onOpenFriends={onOpenFriends}
        onJoinVoice={onJoinVoice}
        onOpenCall={onOpenCall}
        onLeaveCall={onLeaveCall}
        onOpenSettings={onOpenSettings}
        onOpenProfile={onOpenProfile}
      />
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Ana, Online' }))
    expect(onOpenProfile).toHaveBeenCalledWith('u1')
  })

  it('abre no primeiro servidor, com os canais dele', async () => {
    await setup()
    expect(await screen.findByRole('button', { name: 'geral' })).toBeOnTheScreen()
    expect(screen.getByText('BH RX')).toBeOnTheScreen()
    expect(channels).toHaveBeenCalledWith('s1')
  })

  // Regressão: a cada reconexão (toda volta do segundo plano) a lista recarrega e tirava a pessoa das DMs.
  it('nas DMs, recarregar os servidores não joga para o primeiro servidor', async () => {
    await setup()
    await screen.findByRole('button', { name: 'geral' })
    await fireEvent.press(screen.getByRole('button', { name: 'Mensagens diretas' }))
    await act(async () => useServersStore.getState().load())
    expect(screen.getByLabelText('Encontre ou comece uma conversa')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'geral' })).toBeNull()
  })

  it('reabre no servidor em que a pessoa estava', async () => {
    useSelectedServerStore.setState({ serverId: 's2', chosen: true })
    await setup()
    expect(await screen.findByRole('button', { name: 'avisos' })).toBeOnTheScreen()
    expect(channels).not.toHaveBeenCalledWith('s1')
  })

  it('servidor suspenso: no lugar dos canais, o aviso com o motivo; suspender e reativar mudam na hora', async () => {
    const suspended = { ...srv('s1', 'BH RX'), suspended_at: '2026-12-28T15:00:00Z', suspended_reason: 'Spam em massa' }
    servers.mockResolvedValue([suspended, srv('s2', 'Stations')])
    await setup()
    expect(await screen.findByText('Este servidor foi suspenso')).toBeOnTheScreen()
    expect(screen.getByText('Spam em massa')).toBeOnTheScreen()
    expect(channels).not.toHaveBeenCalled()
    await act(async () => useServersStore.getState().replaceServer({ ...suspended, suspended_at: null, suspended_reason: '' }))
    expect(await screen.findByRole('button', { name: 'geral' })).toBeOnTheScreen()
    await act(async () => useServersStore.getState().replaceServer(suspended))
    expect(screen.getByText('Este servidor foi suspenso')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'geral' })).toBeNull()
  })

  it('tocar em outro servidor carrega os canais dele', async () => {
    await setup()
    await screen.findByRole('button', { name: 'geral' })
    await fireEvent.press(screen.getByRole('button', { name: 'Stations' }))
    expect(await screen.findByRole('button', { name: 'avisos' })).toBeOnTheScreen()
  })

  it('tocar num canal de texto avisa quem abre o chat', async () => {
    await setup()
    await fireEvent.press(await screen.findByRole('button', { name: 'geral' }))
    expect(onOpenChannel).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1', name: 'geral' }))
  })

  it('tocar num canal de voz entra na chamada', async () => {
    channels.mockImplementation(async () => [{ ...ch('v1', 'sala-1', 's1'), type: 'voice' }])
    await setup()
    await fireEvent.press(await screen.findByRole('button', { name: 'sala-1' }))
    expect(onJoinVoice).toHaveBeenCalledWith(expect.objectContaining({ id: 'v1' }))
  })

  it('em chamada, a barra aparece acima do painel e abre a tela cheia', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', name: 'sala-1' })
    await setup()
    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir chamada em sala-1' }))
    expect(onOpenCall).toHaveBeenCalled()
  })

  // #921: a pessoa da chamada privada fica logo abaixo do ícone de DMs.
  it('em chamada privada (mesmo tocando para o outro), a pessoa entra no trilho e o toque volta para a chamada', async () => {
    useCallSessionStore.getState().begin({ callId: 'k1', kind: 'dm', phase: 'outgoing', name: 'Ana', conversationId: 'd1' })
    await setup()
    await fireEvent.press(await screen.findByRole('button', { name: 'Ana, em chamada' }))
    expect(onOpenCall).toHaveBeenCalledTimes(1)
    expect(onOpenConversation).not.toHaveBeenCalled()
    await act(async () => useCallSessionStore.getState().reset())
    expect(screen.queryByRole('button', { name: 'Ana, em chamada' })).toBeNull()
  })

  it('grupo em chamada vem antes da DM não lida, que continua abrindo a conversa', async () => {
    const base = { members: [], created_at: '2026-11-01', updated_at: '2026-11-01' }
    const ana = { id: 'u2', username: 'ana', display_name: 'Ana' }
    jest.mocked(listConversations).mockResolvedValueOnce([
      { ...base, id: 'd1', type: 'dm', name: '', other_user: ana, unread_count: 1 },
      { ...base, id: 'g1', type: 'group', name: 'Turma', unread_count: 2 }
    ])
    useCallSessionStore.getState().begin({ callId: 'k1', kind: 'group', phase: 'active', name: 'Turma', conversationId: 'g1' })
    await setup()
    await screen.findByRole('button', { name: 'Ana, 1 mensagem não lida' })
    const rail = screen.getAllByRole('button', { name: /^(Turma|Ana), / })
    expect(rail.map((button) => button.props.accessibilityLabel)).toEqual(['Turma, em chamada, 2 mensagens não lidas', 'Ana, 1 mensagem não lida'])
    await fireEvent.press(screen.getByRole('button', { name: 'Ana, 1 mensagem não lida' }))
    expect(onOpenConversation).toHaveBeenCalledWith({ id: 'd1', title: 'Ana', type: 'dm' })
    expect(onOpenCall).not.toHaveBeenCalled()
  })

  it('canal de voz e chamada que só toca para mim não entram no trilho', async () => {
    useCallSessionStore.getState().begin({ callId: 'k1', kind: 'channel', phase: 'active', name: 'sala-1', channelId: 'v1' })
    await setup()
    expect(screen.queryByRole('button', { name: /, em chamada/ })).toBeNull()
    await act(async () => useCallSessionStore.getState().begin({ callId: 'k2', kind: 'dm', phase: 'ringing', name: 'Ana', conversationId: 'd1' }))
    expect(screen.queryByRole('button', { name: /, em chamada/ })).toBeNull()
  })

  it('DMs: o ícone do topo abre o painel com a busca e a lista de conversas', async () => {
    await setup()
    await screen.findByRole('button', { name: 'geral' })
    await fireEvent.press(screen.getByRole('button', { name: 'Mensagens diretas' }))
    expect(screen.getByLabelText('Encontre ou comece uma conversa')).toBeOnTheScreen()
    expect(await screen.findByText('Você ainda não tem conversas.')).toBeOnTheScreen()
  })

  it('a engrenagem do painel abre as configurações', async () => {
    await setup()
    await fireEvent.press(screen.getByRole('button', { name: 'Configurações' }))
    expect(onOpenSettings).toHaveBeenCalled()
  })

  // Regressão: enquanto os servidores não chegavam, a tela mostrava as DMs vazias ("Você ainda não tem conversas.").
  it('servidores ainda carregando: diz que está carregando, sem um vazio falso', async () => {
    servers.mockReturnValue(new Promise(() => {}))
    await setup()
    expect(screen.getByLabelText('Carregando')).toBeOnTheScreen()
    expect(screen.queryByText('Você ainda não tem conversas.')).toBeNull()
  })

  it('falha ao carregar os servidores: aviso e tentar de novo', async () => {
    servers.mockRejectedValueOnce(new Error('rede'))
    await setup()
    expect(await screen.findByText('Não foi possível carregar os servidores.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'geral' })).toBeOnTheScreen())
  })
})
