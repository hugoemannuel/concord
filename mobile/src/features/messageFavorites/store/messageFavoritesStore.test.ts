import { ApiError } from '../../../shared/api/client'
import { addMessageFavorite, listMessageFavoriteIds, removeMessageFavorite } from '../api/messageFavorites'
import { useMessageFavoritesStore } from './messageFavoritesStore'

jest.mock('../api/messageFavorites', () => ({
  listMessageFavoriteIds: jest.fn(),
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
})
