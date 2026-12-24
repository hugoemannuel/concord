import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { addFavoriteGif, listFavoriteGifs, removeFavoriteGif } from '../api/gifFavorites'
import { gifFromMessage } from '../lib/gifFavorites'
import { useGifFavoritesStore } from './gifFavoritesStore'

jest.mock('../api/gifFavorites', () => ({ addFavoriteGif: jest.fn(), listFavoriteGifs: jest.fn(), removeFavoriteGif: jest.fn() }))

const gif = (id: string) => ({ id, title: '', url: 'u', preview_url: '', width: 1, height: 1 })
const ids = () => useGifFavoritesStore.getState().favorites.map((f) => f.id)

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useGifFavoritesStore.setState({ favorites: [gif('a')], ownerId: 'eu' })
})

describe('gifFavoritesStore', () => {
  it('a mesma conta não busca de novo; outra conta recarrega', async () => {
    jest.mocked(listFavoriteGifs).mockResolvedValue([gif('z')])
    await useGifFavoritesStore.getState().load('eu')
    expect(listFavoriteGifs).not.toHaveBeenCalled()
    await useGifFavoritesStore.getState().load('outra')
    expect(ids()).toEqual(['z'])
  })

  it('favoritar aparece na hora, em primeiro; tirar some', async () => {
    jest.mocked(addFavoriteGif).mockResolvedValue([gif('b'), gif('a')])
    jest.mocked(removeFavoriteGif).mockResolvedValue([gif('b')])
    const adding = useGifFavoritesStore.getState().toggle(gif('b'))
    expect(ids()).toEqual(['b', 'a'])
    await adding
    await useGifFavoritesStore.getState().toggle(gif('a'))
    expect(ids()).toEqual(['b'])
  })

  it('servidor recusou: desfaz e avisa (409 = limite)', async () => {
    jest.mocked(addFavoriteGif).mockRejectedValue(new ApiError(409, 'x'))
    await useGifFavoritesStore.getState().toggle(gif('b'))
    expect(ids()).toEqual(['a'])
    expect(useToastStore.getState().current?.text).toBe('Limite de 200 GIFs favoritos.')
  })
})

describe('gifFromMessage', () => {
  it('tira o id da URL do GIPHY e da KLIPY; URL estranha não dá para favoritar', () => {
    expect(gifFromMessage('https://media3.giphy.com/media/v1.abc/xyz/giphy.gif')?.id).toBe('xyz')
    const hash = 'a'.repeat(32)
    expect(gifFromMessage(`https://static.klipy.com/ii/${hash}/aa/bb/x.gif`, { width: 10, height: 20 })).toMatchObject({ id: hash, width: 10, height: 20 })
    expect(gifFromMessage('https://exemplo.com/a.gif')).toBeNull()
  })
})
