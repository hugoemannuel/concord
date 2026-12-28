import { renderHook } from '@testing-library/react-native'
import { act } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useIncomingCallStore } from '../../call/store/incomingCallStore'
import { useServersStore } from '../../servers/store/serversStore'

const mockPush = jest.fn()
const mockCurrentRoute = jest.fn()
const mockDispatch = jest.fn()
let mockScreens: object[] = []
const mockNavigation = { current: { getCurrentRoute: () => mockCurrentRoute(), getRootState: () => ({ key: 'raiz', routes: mockScreens }), dispatch: mockDispatch } }
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), useNavigationContainerRef: () => mockNavigation }))

let mockTapListener: ((d: Record<string, unknown> | undefined) => void) | null = null
const mockUnsubscribe = jest.fn()
const mockTakeLaunchTap = jest.fn()
let mockReplyListener: ((input: unknown) => void) | null = null
const mockUnsubscribeReply = jest.fn()
jest.mock('../lib/expoPush', () => ({
  onNotificationTap: (cb: typeof mockTapListener) => {
    mockTapListener = cb
    return mockUnsubscribe
  },
  onQuickReply: (cb: typeof mockReplyListener) => {
    mockReplyListener = cb
    return mockUnsubscribeReply
  },
  takeLaunchTap: () => mockTakeLaunchTap()
}))

const mockSendQuickReply = jest.fn().mockResolvedValue('sent')
jest.mock('../lib/quickReplySend', () => ({ sendQuickReply: (input: unknown) => mockSendQuickReply(input) }))

const mockHandleCallInviteTap = jest.fn().mockResolvedValue(undefined)
jest.mock('../../call/lib/callInviteTap', () => ({ handleCallInviteTap: (d: unknown) => mockHandleCallInviteTap(d) }))
const mockGroupCalls = jest.fn()
jest.mock('../../call/api/calls', () => ({ getActiveDmCall: jest.fn(), listGroupCalls: () => mockGroupCalls() }))

jest.mock('../../agenda/api/agenda', () => ({ seeReminders: jest.fn().mockResolvedValue(undefined) }))

import { useNotificationTap } from './useNotificationTap'

beforeEach(() => {
  jest.clearAllMocks()
  mockTapListener = null
  mockScreens = []
  mockReplyListener = null
  mockTakeLaunchTap.mockResolvedValue(undefined)
  useAuthStore.setState({ status: 'signedIn' })
})

describe('useNotificationTap', () => {
  it('toque numa DM abre a conversa', async () => {
    await renderHook(() => useNotificationTap())
    act(() => mockTapListener?.({ type: 'dm', conversation_id: 'c1', conversation_type: 'dm', name: 'Ana' }))
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/dm/[conversationId]',
      params: { conversationId: 'c1', name: 'Ana', type: 'dm' }
    })
  })

  // Regressão: cada toque empilhava mais uma tela da mesma conversa.
  it('a conversa já está aberta: não abre outra por cima; coberta por outra tela, volta para ela', async () => {
    await renderHook(() => useNotificationTap())
    const data = { type: 'dm', conversation_id: 'c1', name: 'Ana' }
    mockScreens = [{ name: 'index' }, { name: 'dm/[conversationId]', params: { conversationId: 'c1' } }]
    act(() => mockTapListener?.(data))
    mockScreens = [...mockScreens, { name: 'perfil/[id]', params: { id: 'u1' } }]
    act(() => mockTapListener?.(data))
    expect(mockPush).not.toHaveBeenCalled()
    expect(mockDispatch.mock.calls).toEqual([[{ type: 'POP', payload: { count: 1 }, target: 'raiz' }]])
  })

  it('grupo ligando: abre a conversa e, se ainda toca, a tela de atender', async () => {
    useAuthStore.setState({ user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@e.co' } })
    mockGroupCalls.mockResolvedValue([{ conversation_id: 'g1', call_id: 'c1', participants: ['u1'], ringing: ['me'] }])
    await renderHook(() => useNotificationTap())
    await act(async () => mockTapListener?.({ type: 'dm', conversation_type: 'group', conversation_id: 'g1', name: 'Turma', call_id: 'c1', caller_id: 'u1', caller_name: 'Ana' }))
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/dm/[conversationId]', params: { conversationId: 'g1', name: 'Turma', type: 'group' } })
    expect(useIncomingCallStore.getState().call).toMatchObject({ callId: 'c1', group: { name: 'Turma' } })
  })

  it('toque que abriu o app do zero também navega', async () => {
    mockTakeLaunchTap.mockResolvedValue({ type: 'friend_request', username: 'ana' })
    await renderHook(() => useNotificationTap())
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/amigos', params: { aba: 'pendentes' } })
  })

  it('toque na chamada recebida consulta o servidor em vez de navegar', async () => {
    await renderHook(() => useNotificationTap())
    const data = { type: 'call_invite', call_id: 'c1', conversation_id: 'cv1', name: 'Ana' }
    act(() => mockTapListener?.(data))
    expect(mockHandleCallInviteTap).toHaveBeenCalledWith(data)
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('dados desconhecidos não navegam', async () => {
    await renderHook(() => useNotificationTap())
    act(() => mockTapListener?.({ type: 'x' }))
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('sem sessão aberta não ouve toques (as telas estão protegidas)', async () => {
    useAuthStore.setState({ status: 'signedOut' })
    await renderHook(() => useNotificationTap())
    expect(mockTapListener).toBeNull()
    expect(mockTakeLaunchTap).not.toHaveBeenCalled()
  })

  it('desinscreve ao desmontar', async () => {
    const { unmount } = await renderHook(() => useNotificationTap())
    await unmount()
    expect(mockUnsubscribe).toHaveBeenCalled()
    expect(mockUnsubscribeReply).toHaveBeenCalled()
  })

  it('Responder com o app aberto envia a resposta sem abrir a conversa', async () => {
    await renderHook(() => useNotificationTap())
    const input = { identifier: 'n1', text: 'oi', data: { type: 'dm', conversation_id: 'c1' } }
    act(() => mockReplyListener?.(input))
    expect(mockSendQuickReply).toHaveBeenCalledWith(input)
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('toque numa mensagem de tópico abre o canal pai e o tópico por cima', async () => {
    useServersStore.setState({ channelsByServer: { s1: [{ id: 'c1', server_id: 's1', name: 'geral', type: 'text', created_by: 'u', created_at: '', updated_at: '' }] } })
    await renderHook(() => useNotificationTap())
    await act(async () => mockTapListener?.({ type: 'mention', channel_id: 't1', parent_id: 'c1', server_id: 's1', name: 'Raid' }))
    expect(mockPush.mock.calls.map(([route]) => route.pathname)).toEqual(['/canal/[channelId]', '/topico/[topicId]'])
  })

  it('toque no lembrete de uma mensagem de tópico abre o tópico, não um canal com o id dele', async () => {
    useServersStore.setState({ channelsByServer: { s1: [{ id: 'c1', server_id: 's1', name: 'geral', type: 'text', created_by: 'u', created_at: '', updated_at: '' }] } })
    await renderHook(() => useNotificationTap())
    await act(async () => mockTapListener?.({ type: 'reminder', reminder_id: 'r1', message_id: 'm1', channel_id: 't1', parent_id: 'c1', server_id: 's1', name: 'Raid' }))
    expect(mockPush.mock.calls.map(([route]) => route.pathname)).toEqual(['/canal/[channelId]', '/topico/[topicId]'])
    expect(mockPush.mock.calls[1][0].params.topicId).toBe('t1')
  })

  it('com o próprio tópico na frente não abre outro; coberto pelo perfil, abre', async () => {
    await renderHook(() => useNotificationTap())
    const data = { type: 'mention', channel_id: 't1', parent_id: 'c1', server_id: 's1', name: 'Raid' }
    mockCurrentRoute.mockReturnValue({ name: 'topico/[topicId]', params: { topicId: 't1' } })
    await act(async () => mockTapListener?.(data))
    expect(mockPush).not.toHaveBeenCalled()
    mockCurrentRoute.mockReturnValue({ name: 'perfil/[id]', params: { id: 'u1' } })
    await act(async () => mockTapListener?.(data))
    expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/topico/[topicId]' }))
  })
})
