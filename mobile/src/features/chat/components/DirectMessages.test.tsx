import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Vibration } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { drag } from '../../../../tests/mocks/drag'
import type { WsEvent } from '../../../shared/api/ws'
import { useToastStore } from '../../../shared/store/toastStore'
import { SheetProvider } from '../../../shared/ui/sheet/sheetHost'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { useAuthStore } from '../../auth/store/authStore'
import { listFriends } from '../../friends/api/friends'
import { fetchPresence } from '../../friends/api/presence'
import { usePresenceStore } from '../../friends/store/presenceStore'
import { getOrCreateConversationWith, hideConversation, listConversations, markConversationRead, type ConversationPerson, type ConversationSummary } from '../api/conversations'
import { useConversationsStore } from '../store/conversationsStore'
import { DirectMessages } from './DirectMessages'
import { fetchActivities } from '../../activity/api/activities'

jest.mock('expo-secure-store')
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/conversations')
jest.mock('../../friends/api/friends')
jest.mock('../../friends/api/presence')
let wsHandler: (event: WsEvent) => void = () => {}
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: jest.fn((l: (e: WsEvent) => void) => ((wsHandler = l), () => {}))
}))
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: jest.fn(() => () => {}) }))

const list = jest.mocked(listConversations)
const friends = jest.mocked(listFriends)
const presence = jest.mocked(fetchPresence)
const hide = jest.mocked(hideConversation)
const open = jest.mocked(getOrCreateConversationWith)

const person = (id: string, name: string): ConversationPerson => ({ id, username: id, display_name: name })
const ME = person('me', 'Eu')
const dm = (id: string, other: ConversationPerson, at: string): ConversationSummary => ({
  id,
  type: 'dm',
  name: '',
  other_user: other,
  members: [ME, other],
  unread_count: 0,
  created_at: at,
  updated_at: at
})
const group = (id: string, name: string, at: string): ConversationSummary => ({
  id,
  type: 'group',
  name,
  members: [ME, person('a', 'A'), person('b', 'B')],
  unread_count: 0,
  created_at: at,
  updated_at: at
})
const T1 = '2026-10-28T10:00:00Z'
const T2 = '2026-10-28T11:00:00Z'

describe('DirectMessages', () => {
  const onOpenConversation = jest.fn()
  const onOpenFriends = jest.fn()
  const setup = () => render(<DirectMessages onOpenConversation={onOpenConversation} onOpenFriends={onOpenFriends} />)

  beforeEach(() => {
    jest.clearAllMocks()
    useFriendsStore.setState({ pending: [] })
    useConversationsStore.setState(useConversationsStore.getInitialState(), true)
    usePresenceStore.setState(usePresenceStore.getInitialState(), true)
    useAuthStore.setState({ user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@x.co' } })
    list.mockResolvedValue([dm('d1', person('u1', 'Paulo Kogos'), T1), group('g1', 'DEVS do SALINHA', T2)])
    friends.mockResolvedValue([person('f1', 'Maria José'), person('u1', 'Paulo Kogos')])
    presence.mockResolvedValue({ u1: 'online' })
  })

  it('segurar uma DM oferece fechá-la; ela some da lista', async () => {
    hide.mockResolvedValue(undefined)
    await setup()
    await fireEvent(await screen.findByRole('button', { name: 'Paulo Kogos' }), 'longPress')
    list.mockResolvedValue([group('g1', 'DEVS do SALINHA', T2)])
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Fechar DM' }))
    expect(hide).toHaveBeenCalledWith('d1')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Paulo Kogos' })).toBeNull())
  })

  describe('marcar como lida sem abrir', () => {
    const inApp = () =>
      render(
        <GestureHandlerRootView>
          <SheetProvider>
            <DirectMessages onOpenConversation={onOpenConversation} onOpenFriends={onOpenFriends} />
          </SheetProvider>
        </GestureHandlerRootView>
      )
    beforeEach(() => {
      jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
      jest.mocked(markConversationRead).mockResolvedValue(undefined)
      list.mockResolvedValue([{ ...dm('d1', person('u1', 'Paulo Kogos'), T1), unread_count: 3 }, { ...group('g1', 'DEVS do SALINHA', T2), unread_count: 2 }])
    })

    it.each([['d1', 'Paulo Kogos'], ['g1', 'DEVS do SALINHA']])('arrastar a linha para a esquerda (%s)', async (id, name) => {
      await inApp()
      await screen.findByText(name)
      await drag(`lida-${id}`, { translationX: -90 })
      expect(markConversationRead).toHaveBeenCalledWith(id)
      expect(screen.getByRole('button', { name })).toBeOnTheScreen()
      expect(onOpenConversation).not.toHaveBeenCalled()
      // Lida: não há mais o que marcar.
      expect((getByGestureTestId(`lida-${id}`) as unknown as { config: { enabled: boolean } }).config.enabled).toBe(false)
    })

    it('pelo menu da DM e pelos detalhes do grupo', async () => {
      await inApp()
      await fireEvent(await screen.findByRole('button', { name: /^Paulo Kogos/ }), 'longPress')
      await fireEvent.press(screen.getByRole('menuitem', { name: 'Marcar como lida' }))
      expect(markConversationRead).toHaveBeenCalledWith('d1')
      await fireEvent(screen.getByRole('button', { name: /^DEVS do SALINHA/ }), 'longPress')
      await fireEvent.press(screen.getByRole('button', { name: 'Marcar como lida' }))
      expect(markConversationRead).toHaveBeenCalledWith('g1')
      expect(screen.queryByRole('button', { name: 'Marcar como lida' })).toBeNull()
    })

    it('o servidor recusou: avisa e o selo volta', async () => {
      jest.mocked(markConversationRead).mockRejectedValue(new Error('rede'))
      await inApp()
      await screen.findByText('Paulo Kogos')
      await drag('lida-d1', { translationX: -90 })
      expect(useToastStore.getState().current?.text).toBe('Não foi possível marcar como lida.')
      expect(await screen.findByRole('button', { name: 'Paulo Kogos, 3 mensagens não lidas' })).toBeOnTheScreen()
    })
  })

  it('falhou ao fechar: avisa e a DM continua', async () => {
    hide.mockRejectedValue(new Error('rede'))
    await setup()
    await fireEvent(await screen.findByRole('button', { name: 'Paulo Kogos' }), 'longPress')
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Fechar DM' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Não foi possível fechar a DM.'))
    expect(screen.getByRole('button', { name: 'Paulo Kogos' })).toBeOnTheScreen()
  })

  it('segurar um grupo abre os detalhes dele', async () => {
    await setup()
    await fireEvent(await screen.findByRole('button', { name: 'DEVS do SALINHA' }), 'longPress')
    expect(screen.getByText('Detalhes do grupo')).toBeOnTheScreen()
  })

  it('pedidos de amizade à espera aparecem no atalho Amigos', async () => {
    useFriendsStore.setState({ pending: [{ direction: 'incoming' }, { direction: 'outgoing' }] as never })
    await setup()
    expect(await screen.findByRole('button', { name: 'Amigos, 1 pedido de amizade' })).toBeOnTheScreen()
  })

  it('mostra as conversas: DM pelo nome do outro e grupo com "N membros"', async () => {
    await setup()
    expect(await screen.findByRole('button', { name: 'Paulo Kogos' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'DEVS do SALINHA' })).toBeOnTheScreen()
    expect(screen.getByText('3 membros')).toBeOnTheScreen()
    expect(screen.getByText('Mensagens diretas')).toBeOnTheScreen()
  })

  it('conversa com não lidas mostra o selo com o número', async () => {
    list.mockResolvedValue([{ ...dm('d1', person('u1', 'Paulo Kogos'), T1), unread_count: 3 }, group('g1', 'DEVS do SALINHA', T2)])
    await setup()
    // Regressão: o leitor de tela dizia só o nome da conversa.
    expect(await screen.findByRole('button', { name: 'Paulo Kogos, 3 mensagens não lidas' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'DEVS do SALINHA' })).toBeOnTheScreen()
  })

  it('a DM 1 a 1 mostra a presença; o grupo não', async () => {
    await setup()
    await screen.findByRole('button', { name: 'Paulo Kogos' })
    await waitFor(() => expect(screen.getByLabelText('Online')).toBeOnTheScreen())
    expect(screen.getAllByLabelText(/Online|Offline|Ausente|Não perturbe/)).toHaveLength(1)
  })

  it('o status mudou: troca a bolinha da pessoa', async () => {
    await setup()
    await waitFor(() => expect(screen.getByLabelText('Online')).toBeOnTheScreen())
    await act(async () => usePresenceStore.getState().apply({ user_id: 'u1', status: 'dnd' }))
    expect(screen.getByLabelText('Não perturbe')).toBeOnTheScreen()
  })

  // Regressão: a lista vazia de antes da resposta parecia "não tenho conversas".
  it('ainda carregando: diz que está carregando, sem o vazio', async () => {
    list.mockReturnValue(new Promise(() => {}))
    await setup()
    expect(screen.getByLabelText('Carregando')).toBeOnTheScreen()
    expect(screen.queryByText('Você ainda não tem conversas.')).toBeNull()
  })

  it('já carregadas ao entrar na conta: abrir as DMs não busca de novo', async () => {
    useConversationsStore.setState({ status: 'ready', conversations: [dm('d1', person('u1', 'Paulo Kogos'), T1)] })
    await setup()
    expect(screen.getByRole('button', { name: 'Paulo Kogos' })).toBeOnTheScreen()
    expect(list).not.toHaveBeenCalled()
  })

  it('o botão Amigos abre a tela de amigos', async () => {
    await setup()
    await fireEvent.press(await screen.findByRole('button', { name: 'Amigos' }))
    expect(onOpenFriends).toHaveBeenCalled()
  })

  it('tocar numa conversa avisa quem abre o chat', async () => {
    await setup()
    await fireEvent.press(await screen.findByRole('button', { name: 'DEVS do SALINHA' }))
    expect(onOpenConversation).toHaveBeenCalledWith({ id: 'g1', title: 'DEVS do SALINHA', type: 'group' })
  })

  it('a busca filtra as conversas sem acento nem maiúsculas', async () => {
    await setup()
    await screen.findByRole('button', { name: 'Paulo Kogos' })
    await fireEvent.changeText(screen.getByLabelText('Encontre ou comece uma conversa'), 'KOGOS')
    expect(screen.getByRole('button', { name: 'Paulo Kogos' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'DEVS do SALINHA' })).toBeNull()
  })

  it('a busca oferece amigo sem conversa; tocar abre (cria) a DM', async () => {
    open.mockResolvedValue({ id: 'novo' })
    await setup()
    await screen.findByRole('button', { name: 'Paulo Kogos' })
    await fireEvent.changeText(screen.getByLabelText('Encontre ou comece uma conversa'), 'jose')
    // o botão "Amigos" do topo e o título da seção dos resultados
    await waitFor(() => expect(screen.getAllByText('Amigos')).toHaveLength(2))
    await fireEvent.press(screen.getByRole('button', { name: 'Maria José' }))
    await waitFor(() => expect(onOpenConversation).toHaveBeenCalledWith({ id: 'novo', title: 'Maria José', type: 'dm' }))
    expect(open).toHaveBeenCalledWith('f1')
  })

  it('falha ao abrir a conversa com o amigo: aviso e a busca continua', async () => {
    open.mockRejectedValue(new Error('x'))
    await setup()
    await screen.findByRole('button', { name: 'Paulo Kogos' })
    await fireEvent.changeText(screen.getByLabelText('Encontre ou comece uma conversa'), 'jose')
    await fireEvent.press(await screen.findByRole('button', { name: 'Maria José' }))
    expect(await screen.findByText('Não foi possível abrir a conversa.')).toBeOnTheScreen()
    expect(onOpenConversation).not.toHaveBeenCalled()
  })

  it('busca sem nenhum resultado', async () => {
    await setup()
    await screen.findByRole('button', { name: 'Paulo Kogos' })
    await fireEvent.changeText(screen.getByLabelText('Encontre ou comece uma conversa'), 'zzzz')
    expect(screen.getByText('Nada encontrado.')).toBeOnTheScreen()
  })

  it('sem conversas: convite', async () => {
    list.mockResolvedValue([])
    await setup()
    expect(await screen.findByText('Você ainda não tem conversas.')).toBeOnTheScreen()
  })

  it('falha ao carregar: aviso e tentar de novo', async () => {
    list.mockRejectedValueOnce(new Error('rede'))
    await setup()
    expect(await screen.findByText('Não foi possível carregar as conversas.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('button', { name: 'Paulo Kogos' })).toBeOnTheScreen()
  })
})

describe('DirectMessages: faixa e moldura (#482)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useFriendsStore.setState({ pending: [] })
    useConversationsStore.setState(useConversationsStore.getInitialState(), true)
    usePresenceStore.setState(usePresenceStore.getInitialState(), true)
    useAuthStore.setState({ user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@x.co' } })
    const paulo = { ...person('u1', 'Paulo Kogos'), nameplate_url: '/api/profile-media/f', avatar_decoration_url: '/api/profile-media/d' }
    list.mockResolvedValue([dm('d1', paulo, T1)])
    friends.mockResolvedValue([])
    presence.mockResolvedValue({})
  })

  it('a DM 1 a 1 mostra a faixa e a moldura de quem está do outro lado', async () => {
    await render(<DirectMessages onOpenConversation={jest.fn()} onOpenFriends={jest.fn()} />)
    expect(await screen.findByRole('button', { name: 'Paulo Kogos' })).toBeOnTheScreen()
    expect(screen.getByTestId('nameplate-image', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByTestId('avatar-decoration', { includeHiddenElements: true })).toBeTruthy()
  })
})

jest.mock('../../activity/api/activities', () => ({ fetchActivities: jest.fn(() => Promise.resolve({})) }))

describe('DirectMessages: atividade', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useFriendsStore.setState({ pending: [] })
    useConversationsStore.setState(useConversationsStore.getInitialState(), true)
    usePresenceStore.setState(usePresenceStore.getInitialState(), true)
    useAuthStore.setState({ user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@x.co' } })
    list.mockResolvedValue([dm('d1', person('u1', 'Paulo Kogos'), T1)])
    friends.mockResolvedValue([])
    presence.mockResolvedValue({})
  })

  it('a DM mostra o que a outra pessoa está ouvindo embaixo do nome', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({ u1: { listening: { app: 'Spotify', title: 'Música boa', started_at: 1 } } })
    await render(<DirectMessages onOpenConversation={jest.fn()} onOpenFriends={jest.fn()} />)
    expect(await screen.findByText('Ouvindo Música boa')).toBeOnTheScreen()
    expect(fetchActivities).toHaveBeenCalledWith(['u1'])
  })
})
