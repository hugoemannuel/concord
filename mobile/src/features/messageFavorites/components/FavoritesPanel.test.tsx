import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { pullToRefresh } from '../../../../tests/mocks/pull'
import { useToastStore } from '../../../shared/store/toastStore'
import type { Message } from '../../chat/api/messages'
import { listMessageFavorites, removeMessageFavorite, type MessageFavorite } from '../api/messageFavorites'
import { useMessageFavoritesStore } from '../store/messageFavoritesStore'
import { FavoritesPanel } from './FavoritesPanel'

jest.mock('../api/messageFavorites')

const fav = (id: string, content: string): MessageFavorite => ({
  message_id: id,
  favorited_at: '',
  message: { id, author_id: 'u1', content, created_at: '2026-10-28T09:05:00Z', channel_id: 'c1', author: { id: 'u1', username: 'ana', display_name: 'Ana' } } as Message,
  origin: { server_id: 's1', server_name: 'Salinha', channel_name: 'geral' }
})
const list = jest.mocked(listMessageFavorites)

beforeEach(() => {
  jest.resetAllMocks()
  useMessageFavoritesStore.getState().reset()
  useToastStore.setState({ current: null })
})

describe('FavoritesPanel', () => {
  it('lista, busca, abre a mensagem e tira da lista', async () => {
    list.mockResolvedValue([fav('m1', 'reunião'), fav('m2', 'praia')])
    jest.mocked(removeMessageFavorite).mockResolvedValue(undefined)
    const onOpen = jest.fn()
    await render(<FavoritesPanel onOpen={onOpen} />)
    expect(await screen.findByText('reunião')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Buscar nas favoritas'), 'praia')
    expect(screen.queryByText('reunião')).toBeNull()
    await fireEvent.press(screen.getByText('praia'))
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ message_id: 'm2' }))
    await fireEvent.press(screen.getByLabelText('Remover das favoritas'))
    expect(await screen.findByText('Nenhuma favorita com essa busca.')).toBeOnTheScreen()
    expect(removeMessageFavorite).toHaveBeenCalledWith('m2')
  })

  it('sem acesso à conversa: avisa e só deixa tirar; a recusa do servidor vira aviso', async () => {
    list.mockResolvedValue([{ message_id: 'm3', favorited_at: '', unavailable: true }])
    jest.mocked(removeMessageFavorite).mockRejectedValue(new Error('rede'))
    await render(<FavoritesPanel onOpen={jest.fn()} />)
    expect(await screen.findByText('Mensagem indisponível')).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Remover das favoritas'))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Não foi possível remover das favoritas.'))
    expect(screen.getByText('Mensagem indisponível')).toBeOnTheScreen()
  })

  it('falhou: tenta de novo; vazia explica como favoritar', async () => {
    list.mockRejectedValueOnce(new Error('rede')).mockResolvedValueOnce([])
    await render(<FavoritesPanel onOpen={jest.fn()} />)
    expect(await screen.findByText('Não foi possível carregar as favoritas.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Tentar de novo'))
    expect(await screen.findByText('Nenhuma mensagem favorita ainda')).toBeOnTheScreen()
  })

  it('puxar para atualizar traz a favorita nova; se falhar, avisa e a lista fica', async () => {
    list.mockResolvedValueOnce([fav('m1', 'reunião')]).mockResolvedValueOnce([fav('m1', 'reunião'), fav('m2', 'praia')]).mockRejectedValueOnce(new Error('rede'))
    await render(<FavoritesPanel onOpen={jest.fn()} />)
    await screen.findByText('reunião')
    await pullToRefresh('favoritas')
    expect(screen.getByText('praia')).toBeOnTheScreen()
    await pullToRefresh('favoritas')
    expect(useToastStore.getState().current?.text).toBe('Não foi possível atualizar. Tente de novo.')
    expect(screen.getByText('praia')).toBeOnTheScreen()
  })
})
