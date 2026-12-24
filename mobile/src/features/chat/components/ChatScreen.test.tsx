import { fireEvent, render, screen } from '@testing-library/react-native'
import { useActiveRoomStore } from '../store/activeRoomStore'
import { useConversationsStore } from '../store/conversationsStore'
import { useUnreadStore } from '../store/unreadStore'
import { ChatScreen } from './ChatScreen'

const mockKeyboardAvoidingView = jest.fn()
jest.mock('react-native/Libraries/Components/Keyboard/KeyboardAvoidingView', () => {
  const { createElement } = require('react')
  const { View } = require('react-native')
  return {
    __esModule: true,
    default: (props: { children: unknown }) => {
      mockKeyboardAvoidingView(props)
      return createElement(View, null, props.children)
    }
  }
})
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 48, bottom: 24, left: 0, right: 0 })
}))
const mockUseRoomMessages = jest.fn()
let mockMessages: object[] = []
jest.mock('../hooks/useRoomMessages', () => ({
  useRoomMessages: (target: unknown) => {
    mockUseRoomMessages(target)
    return { messages: mockMessages, status: 'ready', hasMore: false, loadMore: jest.fn(), send: jest.fn(), retry: jest.fn() }
  }
}))

jest.mock('../../servers/api/members', () => ({
  getServerDetail: jest.fn().mockResolvedValue({ server: { id: 's1', name: 'Sala', owner_id: 'u1' }, roles: [], members: [{ user_id: 'u1', username: 'ana', display_name: 'Ana' }] })
}))
jest.mock('../../friends/api/presence', () => ({ fetchPresence: jest.fn().mockResolvedValue({ u1: 'online' }) }))

describe('ChatScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useActiveRoomStore.setState({ active: null })
    useUnreadStore.setState(useUnreadStore.getInitialState(), true)
  })

  it('canal: registra o chat aberto, zera as não lidas dele e desfaz ao sair', async () => {
    useUnreadStore.getState().add('c1', 's1')
    useUnreadStore.getState().add('c2', 's1')
    const { unmount } = await render(<ChatScreen variant="channel" id="c1" serverId="s1" title="geral" onBack={() => {}} />)
    expect(useActiveRoomStore.getState().active).toEqual({ kind: 'channel', id: 'c1' })
    expect(useUnreadStore.getState().byChannel.c1).toBeUndefined()
    expect(useUnreadStore.getState().byServer.s1).toBe(1)
    await unmount()
    expect(useActiveRoomStore.getState().active).toBeNull()
  })

  it('conversa: registra o chat aberto e zera a não lida da conversa', async () => {
    useConversationsStore.setState({
      conversations: [{ id: 'd1', type: 'dm', name: '', members: [], unread_count: 4, created_at: '', updated_at: '' }]
    })
    await render(<ChatScreen variant="dm" id="d1" title="Paulo" onBack={() => {}} />)
    expect(useActiveRoomStore.getState().active).toEqual({ kind: 'conversation', id: 'd1' })
    expect(useConversationsStore.getState().conversations[0].unread_count).toBe(0)
  })

  // Regressão: o chat fica abaixo do paddingTop (área segura) do layout; o KeyboardAvoidingView mede
  // a posição relativa ao pai e subestimava o deslocamento: o campo de envio ficava atrás do teclado.
  it('compensa a área segura do topo no deslocamento do teclado', async () => {
    await render(<ChatScreen variant="channel" id="c1" title="geral" onBack={() => {}} />)
    expect(mockKeyboardAvoidingView).toHaveBeenCalledWith(expect.objectContaining({ keyboardVerticalOffset: 48 }))
  })

  it('canal: histórico do canal, # no topo e campo "Mensagem para #nome"', async () => {
    await render(<ChatScreen variant="channel" id="c1" title="geral" onBack={() => {}} />)
    expect(mockUseRoomMessages).toHaveBeenCalledWith({ kind: 'channel', id: 'c1' })
    expect(screen.getByText('#')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagem para #geral')).toBeOnTheScreen()
  })

  it('DM 1 a 1: conversa, @ no topo e campo "Mensagem para @nome"', async () => {
    await render(<ChatScreen variant="dm" id="d1" title="Paulo" onBack={() => {}} />)
    expect(mockUseRoomMessages).toHaveBeenCalledWith({ kind: 'conversation', id: 'd1' })
    expect(screen.getByText('@')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagem para @Paulo')).toBeOnTheScreen()
  })

  it('grupo: sem prefixo e campo "Mensagem para o grupo"', async () => {
    await render(<ChatScreen variant="group" id="g1" title="DEVS" onBack={() => {}} />)
    expect(mockUseRoomMessages).toHaveBeenCalledWith({ kind: 'conversation', id: 'g1' })
    expect(screen.queryByText('#')).toBeNull()
    expect(screen.queryByText('@')).toBeNull()
    expect(screen.getByLabelText('Mensagem para o grupo')).toBeOnTheScreen()
  })

  it('DM: tocar no nome do cabeçalho abre o perfil da outra pessoa', async () => {
    const onOpenProfile = jest.fn()
    await render(<ChatScreen variant="dm" id="d1" title="Paulo" peerId="u2" onOpenProfile={onOpenProfile} onBack={() => {}} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Paulo' }))
    expect(onOpenProfile).toHaveBeenCalledWith('u2')
  })

  it('DM com um bot: sem ligar (ele não atende)', async () => {
    mockMessages = [{ id: 'm1', author_id: 'b1', author: { id: 'b1', username: 'dado', display_name: 'Dado', is_bot: true }, conversation_id: 'd1', content: 'oi', created_at: '2026-12-23T10:00:00Z' }]
    await render(<ChatScreen variant="dm" id="d1" title="Dado" peerId="b1" onCall={jest.fn()} onBack={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Iniciar chamada de voz' })).toBeNull()
    mockMessages = []
  })

  it('DM e grupo mostram o botão de ligar; canal não', async () => {
    const onCall = jest.fn()
    const { rerender } = await render(<ChatScreen variant="dm" id="d1" title="Paulo" onCall={onCall} onBack={() => {}} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar chamada de voz' }))
    expect(onCall).toHaveBeenCalledTimes(1)
    await rerender(<ChatScreen variant="group" id="g1" title="DEVS" onCall={onCall} onBack={() => {}} />)
    expect(screen.getByRole('button', { name: 'Iniciar chamada de voz' })).toBeOnTheScreen()
    await rerender(<ChatScreen variant="channel" id="c1" title="geral" onCall={onCall} onBack={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Iniciar chamada de voz' })).toBeNull()
  })

  it('canal e grupo: o nome do cabeçalho não abre perfil (não é uma pessoa só)', async () => {
    await render(<ChatScreen variant="group" id="g1" title="DEVS" onOpenProfile={jest.fn()} onBack={() => {}} />)
    expect(screen.queryByRole('button', { name: 'DEVS' })).toBeNull()
  })

  it('canal de servidor: o ícone de membros abre a lista; tocar numa pessoa abre o perfil', async () => {
    const onOpenProfile = jest.fn()
    await render(<ChatScreen variant="channel" id="c1" serverId="s1" title="geral" onOpenProfile={onOpenProfile} onBack={() => {}} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Membros' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Ana, @ana' }))
    expect(onOpenProfile).toHaveBeenCalledWith('u1')
  })

  it('DM não tem o ícone de membros', async () => {
    await render(<ChatScreen variant="dm" id="d1" title="Paulo" onBack={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Membros' })).toBeNull()
  })
})
