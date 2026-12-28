import { ApiError } from '../../../shared/api/client'
import { addMessageFavorite, listMessageFavoriteIds, listMessageFavorites, removeMessageFavorite } from '../api/messageFavorites'
import { useMessageFavoritesStore } from './messageFavoritesStore'

jest.mock('../api/messageFavorites', () => ({
  listMessageFavoriteIds: jest.fn(),
  listMessageFavorites: jest.fn(),
  addMessageFavorite: jest.fn(),
  removeMessageFavorite: jest.fn()
}))

beforeEach(() => {
  jest.clearAllMocks()
  useMessageFavoritesStore.getState().reset()
})

describe('messageFavoritesStore', () => {
  it('carrega os ids uma vez por conta', async () => {
    jest.mocked(listMessageFavoriteIds).mockResolvedValue(['m1'])
    await useMessageFavoritesStore.getState().loadIds('u1')
    await useMessageFavoritesStore.getState().loadIds('u1')
    expect(listMessageFavoriteIds).toHaveBeenCalledTimes(1)
    expect(useMessageFavoritesStore.getState().ids).toEqual({ m1: true })
  })

  it('favoritar marca na hora e chama o servidor', async () => {
    jest.mocked(addMessageFavorite).mockResolvedValue(undefined)
    const result = await useMessageFavoritesStore.getState().toggle('m2')
    expect(result).toBeNull()
    expect(addMessageFavorite).toHaveBeenCalledWith('m2')
    expect(useMessageFavoritesStore.getState().ids.m2).toBe(true)
  })

  it('servidor recusa: desfaz e devolve o aviso (409 = limite)', async () => {
    jest.mocked(addMessageFavorite).mockRejectedValue(new ApiError(409, 'limit'))
    const result = await useMessageFavoritesStore.getState().toggle('m3')
    expect(result).toBe('Limite de 500 mensagens favoritas.')
    expect(useMessageFavoritesStore.getState().ids.m3).toBeUndefined()
  })

  it('remover das favoritas que falha volta a marcar', async () => {
    jest.mocked(addMessageFavorite).mockResolvedValue(undefined)
    await useMessageFavoritesStore.getState().toggle('m4')
    jest.mocked(removeMessageFavorite).mockRejectedValue(new Error('x'))
    const result = await useMessageFavoritesStore.getState().toggle('m4')
    expect(result).toBe('Não foi possível remover das favoritas.')
    expect(useMessageFavoritesStore.getState().ids.m4).toBe(true)
  })

  it('tirar da lista some na hora; se o servidor recusar, volta para o lugar', async () => {
    const list = ['m1', 'm2'].map((id) => ({ message_id: id, favorited_at: '' }))
    jest.mocked(listMessageFavorites).mockResolvedValue(list)
    await useMessageFavoritesStore.getState().loadList()
    expect(useMessageFavoritesStore.getState().ids).toEqual({ m1: true, m2: true })
    let refuse: (e: Error) => void = () => {}
    jest.mocked(removeMessageFavorite).mockReturnValue(new Promise((_, reject) => (refuse = reject)))
    const removing = useMessageFavoritesStore.getState().toggle('m1')
    expect(useMessageFavoritesStore.getState().items?.map((f) => f.message_id)).toEqual(['m2'])
    refuse(new Error('x'))
    await removing
    expect(useMessageFavoritesStore.getState().items).toEqual(list)
  })
})
