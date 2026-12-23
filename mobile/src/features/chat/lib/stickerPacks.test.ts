import type { ServerSticker, StickerPack } from '../api/stickers'
import { filterPacks, filterStickers } from './stickerPacks'

const sticker = (name: string): ServerSticker => ({ id: name, server_id: '', uploader_id: '', name, content_type: 'image/webp', size_bytes: 1, created_at: '' })
const natal: StickerPack = { id: 'natal', name: 'Natal', stickers: [sticker('Árvore dançando'), sticker('Peru fugindo')] }
const names = (search: string) => filterPacks([natal], search).flatMap((p) => p.stickers.map((s) => s.name))

describe('filterPacks', () => {
  it('sem busca, tudo; com busca, pelo nome sem ligar para acento e maiúscula', () => {
    expect(names(' ')).toHaveLength(2)
    expect(names('ARVORE')).toEqual(['Árvore dançando'])
  })

  it('o nome do pacote traz o pacote todo; sem nada que combine, ele some', () => {
    expect(names('natal')).toHaveLength(2)
    expect(filterPacks([natal], 'gato')).toEqual([])
  })
})

describe('filterStickers', () => {
  it('as do servidor, pelo mesmo critério', () => {
    expect(filterStickers(natal.stickers, 'peru').map((s) => s.name)).toEqual(['Peru fugindo'])
    expect(filterStickers(natal.stickers, '')).toHaveLength(2)
  })
})
