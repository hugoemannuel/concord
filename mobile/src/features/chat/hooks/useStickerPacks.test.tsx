import { renderHook, waitFor } from '@testing-library/react-native'
import { fetchStickerPacks } from '../api/stickers'
import { useStickerPacks } from './useStickerPacks'

jest.mock('../api/stickers', () => ({ fetchStickerPacks: jest.fn() }))
const natal = { id: 'natal', name: 'Natal', stickers: [] }

describe('useStickerPacks', () => {
  beforeEach(() => jest.clearAllMocks())

  it('busca só com a aba aberta', async () => {
    jest.mocked(fetchStickerPacks).mockResolvedValue([natal])
    await renderHook(() => useStickerPacks(false))
    expect(fetchStickerPacks).not.toHaveBeenCalled()
    const { result } = await renderHook(() => useStickerPacks(true))
    await waitFor(() => expect(result.current).toEqual([natal]))
  })

  it('sem rede ou num servidor antigo, sem a rota: nenhum pacote', async () => {
    jest.mocked(fetchStickerPacks).mockRejectedValue(new Error('404'))
    const { result } = await renderHook(() => useStickerPacks(true))
    await waitFor(() => expect(fetchStickerPacks).toHaveBeenCalled())
    expect(result.current).toEqual([])
  })
})
