import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../api/stickers'
import { useStickerPackStore } from './stickerPackStore'

const natal: api.StickerPack = { id: 'natal', name: 'Natal', stickers: [] }

describe('stickerPackStore', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    useStickerPackStore.setState({ packs: [] })
  })

  it('guarda os pacotes da temporada e os tira quando ela acaba', async () => {
    const fetch = vi.spyOn(api, 'fetchStickerPacks').mockResolvedValue([natal])
    await useStickerPackStore.getState().load()
    expect(useStickerPackStore.getState().packs).toEqual([natal])

    fetch.mockResolvedValue([])
    await useStickerPackStore.getState().load()
    expect(useStickerPackStore.getState().packs).toEqual([])
  })

  it('sem rede (ou num servidor antigo, sem a rota) fica com o que tinha', async () => {
    useStickerPackStore.setState({ packs: [natal] })
    vi.spyOn(api, 'fetchStickerPacks').mockRejectedValue(new Error('404'))
    await useStickerPackStore.getState().load()
    expect(useStickerPackStore.getState().packs).toEqual([natal])
  })
})
