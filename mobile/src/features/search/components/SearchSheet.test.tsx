import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { searchMessages } from '../api/search'
import { useSearchStore } from '../store/searchStore'
import { SearchSheet } from './SearchSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/search', () => ({ searchMessages: jest.fn() }))

const result = (id: string, over = {}) => ({ id, author_id: 'u1', author: { id: 'u1', username: 'ana', display_name: 'Ana' }, content: 'bora jogar hoje', created_at: '2026-12-01T10:00:00Z', ...over })

beforeEach(() => {
  jest.clearAllMocks()
  useSearchStore.getState().close()
  useSearchStore.getState().clearJump()
  useConversationsStore.setState({ conversations: [{ id: 'd1', members: [{ id: 'u1', username: 'ana', display_name: 'Ana' }] } as never] })
})

const field = () => screen.getByLabelText('Buscar em Ana')

describe('SearchSheet', () => {
  it('sugere filtros; "from:" sugere quem está na conversa e escolher completa', async () => {
    await render(<SearchSheet scope={{ kind: 'conversation', id: 'd1' }} name="Ana" room="conversation:d1" onClose={jest.fn()} onOpenChannel={jest.fn()} />)
    expect(screen.getByText('De um usuário específico')).toBeOnTheScreen()
    expect(screen.queryByText('Enviada em um canal específico')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'De um usuário específico' }))
    expect(field().props.value).toBe('from:')
    await fireEvent.press(screen.getByRole('button', { name: 'Ana' }))
    expect(field().props.value).toBe('from:ana ')
  })

  it('buscar mostra a contagem e os resultados; tocar pede o pulo e fecha', async () => {
    jest.mocked(searchMessages).mockResolvedValue({ results: [result('m1', { conversation_id: 'd1' })], total: 1, total_capped: false, offset: 0, limit: 25 } as never)
    const onClose = jest.fn()
    const onOpenChannel = jest.fn()
    await render(<SearchSheet scope={{ kind: 'conversation', id: 'd1' }} name="Ana" room="conversation:d1" onClose={onClose} onOpenChannel={onOpenChannel} />)
    await fireEvent.changeText(field(), 'jogar')
    await fireEvent(field(), 'submitEditing')
    expect(await screen.findByText('1 resultado')).toBeOnTheScreen()
    expect(screen.getByText('jogar')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: /Ana/ }))
    expect(useSearchStore.getState().pendingJump).toEqual({ room: 'conversation:d1', messageId: 'm1' })
    expect(onClose).toHaveBeenCalled()
    expect(onOpenChannel).not.toHaveBeenCalled()
  })

  it('resultado de outro canal do servidor abre o canal', async () => {
    jest.mocked(searchMessages).mockResolvedValue({ results: [result('m2', { channel_id: 'c2', channel_name: 'jogos' })], total: 1, total_capped: false, offset: 0, limit: 25 } as never)
    const onOpenChannel = jest.fn()
    await render(<SearchSheet scope={{ kind: 'server', id: 's1' }} name="Sala" room="channel:c1" onClose={jest.fn()} onOpenChannel={onOpenChannel} />)
    await fireEvent.changeText(screen.getByLabelText('Buscar em Sala'), 'bora')
    await fireEvent(screen.getByLabelText('Buscar em Sala'), 'submitEditing')
    await fireEvent.press(await screen.findByText('jogos'))
    await waitFor(() => expect(onOpenChannel).toHaveBeenCalledWith('c2', 'jogos', undefined))
    expect(useSearchStore.getState().pendingJump).toEqual({ room: 'channel:c2', messageId: 'm2' })
  })

  it('resultado dentro de um tópico leva o canal pai, para abrir o tópico', async () => {
    jest.mocked(searchMessages).mockResolvedValue({ results: [result('m3', { channel_id: 't1', channel_name: 'Raid', topic_parent_id: 'c1' })], total: 1, total_capped: false, offset: 0, limit: 25 } as never)
    const onOpenChannel = jest.fn()
    await render(<SearchSheet scope={{ kind: 'server', id: 's1' }} name="Sala" room="channel:c1" onClose={jest.fn()} onOpenChannel={onOpenChannel} />)
    await fireEvent.changeText(screen.getByLabelText('Buscar em Sala'), 'bora')
    await fireEvent(screen.getByLabelText('Buscar em Sala'), 'submitEditing')
    await fireEvent.press(await screen.findByText('Raid'))
    await waitFor(() => expect(onOpenChannel).toHaveBeenCalledWith('t1', 'Raid', 'c1'))
  })

  it('sem resultado: a mensagem do desktop', async () => {
    jest.mocked(searchMessages).mockResolvedValue({ results: [], total: 0, total_capped: false, offset: 0, limit: 25 } as never)
    await render(<SearchSheet scope={{ kind: 'conversation', id: 'd1' }} name="Ana" room="conversation:d1" onClose={jest.fn()} onOpenChannel={jest.fn()} />)
    await fireEvent.changeText(field(), 'nada')
    await fireEvent(field(), 'submitEditing')
    expect(await screen.findByText('Nenhum resultado')).toBeOnTheScreen()
  })
})
