import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useGroupCallStore } from '../store/groupCallStore'

const mockRing = jest.fn()
jest.mock('../api/calls', () => ({ ringGroupCall: (id: string) => mockRing(id), listGroupCalls: jest.fn() }))

import { GroupCallBanner } from './GroupCallBanner'
import { GroupRingButton } from './GroupRingButton'

const person = (id: string, name: string) => ({ id, username: id, display_name: name })
const running = (over = {}) =>
  useGroupCallStore.getState().apply({ conversation_id: 'g1', call_id: 'c1', participants: ['u1', 'u2'], ringing: [], ...over })
const inCall = () => useCallSessionStore.getState().begin({ callId: 'c1', kind: 'group', phase: 'active', conversationId: 'g1' })

beforeEach(() => {
  jest.clearAllMocks()
  useGroupCallStore.getState().replaceAll([])
  useCallSessionStore.getState().reset()
  useAuthStore.setState({ user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@e.co' } })
  useConversationsStore.setState({
    conversations: [{ id: 'g1', type: 'group', name: 'Turma', members: [person('me', 'Eu'), person('u1', 'Ana'), person('u2', 'Bia')] } as never]
  })
})

describe('GroupCallBanner', () => {
  const onJoin = jest.fn()
  const onOpen = jest.fn()
  const mount = () => render(<GroupCallBanner conversationId="g1" onJoin={onJoin} onOpen={onOpen} />)

  it('sem chamada no grupo não aparece', async () => {
    await mount()
    expect(screen.queryByText('Entrar')).toBeNull()
  })

  it('diz quantos e quem está, e entra', async () => {
    running()
    await mount()
    expect(screen.getByText('Chamada em andamento · 2 pessoas')).toBeOnTheScreen()
    expect(screen.getByText('Ana, Bia')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
    expect(onJoin).toHaveBeenCalledWith('c1')
  })

  it('já na chamada, volta para a tela dela', async () => {
    running()
    inCall()
    await mount()
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir' }))
    expect(onOpen).toHaveBeenCalled()
  })
})

describe('GroupRingButton', () => {
  const button = () => screen.queryByRole('button', { name: 'Chamar quem não entrou' })
  const toast = () => useToastStore.getState().current?.text

  it('só com alguém de fora que não esteja tocando', async () => {
    inCall()
    running({ participants: ['me', 'u1'] })
    await render(<GroupRingButton />)
    expect(button()).toBeOnTheScreen()
    await act(async () => running({ participants: ['me', 'u1'], ringing: ['u2'] }))
    expect(button()).toBeNull()
    await act(async () => running({ participants: ['me', 'u1', 'u2'] }))
    expect(button()).toBeNull()
  })

  it('chama e diz o que aconteceu', async () => {
    inCall()
    running({ participants: ['me', 'u1'] })
    await render(<GroupRingButton />)
    const press = () => fireEvent.press(button()!)
    mockRing.mockResolvedValueOnce({ ringing: ['u2'] })
    await press()
    expect(mockRing).toHaveBeenCalledWith('c1')
    expect(toast()).toBe('Chamando quem não entrou…')
    mockRing.mockResolvedValueOnce({ ringing: [] })
    await press()
    expect(toast()).toBe('Não dá para chamar agora.')
    mockRing.mockRejectedValueOnce(new ApiError(429, 'Você já ligou várias vezes seguidas.'))
    await press()
    expect(toast()).toBe('Você já ligou várias vezes seguidas.')
    mockRing.mockRejectedValueOnce(new Error('rede'))
    await press()
    expect(toast()).toBe('Não foi possível chamar.')
  })
})
