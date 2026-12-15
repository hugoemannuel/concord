import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { deleteMessage } from '../api/messageActions'
import type { Message } from '../api/messages'
import { ChatScreen } from './ChatScreen'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk'), invalidateMediaToken: jest.fn() }))
jest.mock('../../messageFavorites/api/messageFavorites', () => ({ listMessageFavoriteIds: jest.fn().mockResolvedValue([]) }))
jest.mock('../../servers/api/roles', () => ({ listServerRoles: jest.fn().mockResolvedValue([]) }))
jest.mock('../api/messageActions', () => ({
  addReaction: jest.fn().mockResolvedValue(undefined),
  removeReaction: jest.fn().mockResolvedValue(undefined),
  editMessage: jest.fn(),
  deleteMessage: jest.fn().mockResolvedValue(undefined),
  pinMessage: jest.fn(),
  unpinMessage: jest.fn()
}))

const mine: Message = { id: 'm1', author_id: 'eu', author: { id: 'eu', username: 'eu', display_name: 'Eu' }, content: 'minha mensagem', created_at: '2026-12-01T10:00:00Z' }
const theirs: Message = { id: 'm2', author_id: 'ana', author: { id: 'ana', username: 'ana', display_name: 'Ana' }, content: 'vamos jogar?', created_at: '2026-12-01T10:01:00Z' }
const mockSend = jest.fn().mockResolvedValue('ok')
const mockDrop = jest.fn()
jest.mock('../hooks/useRoomMessages', () => ({
  useRoomMessages: () => ({
    messages: [theirs, mine],
    status: 'ready',
    hasMore: false,
    loadMore: jest.fn(),
    send: mockSend,
    retry: jest.fn(),
    patchMessage: jest.fn(),
    dropMessage: mockDrop
  })
}))

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'eu', username: 'eu', display_name: 'Eu' } as never })
})

describe('ChatScreen: ações da mensagem', () => {
  it('segurar, Responder e enviar: a mensagem vai como resposta e a barra some', async () => {
    await render(<ChatScreen variant="dm" id="d1" title="Ana" onBack={() => {}} />)
    await fireEvent(screen.getByText('vamos jogar?'), 'longPress')
    await fireEvent.press(screen.getByText('Responder'))
    expect(screen.getByText('@Ana')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Mensagem para @Ana'), 'bora')
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar' }))
    expect(mockSend).toHaveBeenCalledWith('bora', { replyToId: 'm2' })
    await waitFor(() => expect(screen.queryByLabelText('Cancelar resposta')).toBeNull())
  })

  it('a mensagem dos outros na DM não tem editar nem excluir', async () => {
    await render(<ChatScreen variant="dm" id="d1" title="Ana" onBack={() => {}} />)
    await fireEvent(screen.getByText('vamos jogar?'), 'longPress')
    expect(screen.queryByText('Editar mensagem')).toBeNull()
    expect(screen.queryByText('Excluir mensagem')).toBeNull()
    expect(screen.getByText('Copiar texto')).toBeOnTheScreen()
  })

  it('excluir a minha pede confirmação e tira da lista', async () => {
    await render(<ChatScreen variant="dm" id="d1" title="Ana" onBack={() => {}} />)
    await fireEvent(screen.getByText('minha mensagem'), 'longPress')
    await fireEvent.press(screen.getByText('Excluir mensagem'))
    expect(screen.getByText(/Tem certeza que quer excluir esta mensagem/)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }))
    await waitFor(() => expect(mockDrop).toHaveBeenCalledWith('m1'))
    expect(deleteMessage).toHaveBeenCalledWith({ kind: 'conversation', id: 'd1' }, 'm1')
  })

  it('editar põe o texto no campo e mostra "Editando mensagem"', async () => {
    await render(<ChatScreen variant="dm" id="d1" title="Ana" onBack={() => {}} />)
    await fireEvent(screen.getByText('minha mensagem'), 'longPress')
    await fireEvent.press(screen.getByText('Editar mensagem'))
    expect(screen.getByText('Editando mensagem')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagem para @Ana').props.value).toBe('minha mensagem')
  })

  it('denunciar mensagem dos outros abre ReportSheet e não aparece na própria', async () => {
    await render(<ChatScreen variant="dm" id="d1" title="Ana" onBack={() => {}} />)
    await fireEvent(screen.getByText('minha mensagem'), 'longPress')
    expect(screen.queryByText('Denunciar mensagem')).toBeNull()
    await fireEvent.press(screen.getByLabelText('Fechar ações da mensagem'))

    await fireEvent(screen.getByText('vamos jogar?'), 'longPress')
    await fireEvent.press(screen.getByText('Denunciar mensagem'))
    expect(await screen.findByText('Denunciar mensagem')).toBeOnTheScreen()
    expect(screen.getByText('Esta denúncia será enviada para a administração da Salinha.')).toBeOnTheScreen()
  })
})
