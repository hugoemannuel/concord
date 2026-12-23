import { describe, expect, it } from 'vitest'
import type { ServerSticker, StickerPack } from '../api/stickers'
import { filterPacks } from './stickerPacks'

const sticker = (name: string): ServerSticker => ({
  id: name,
  server_id: '',
  uploader_id: '',
  name,
  content_type: 'image/webp',
  size_bytes: 1,
  created_at: ''
})
const natal: StickerPack = { id: 'natal', name: 'Natal', stickers: [sticker('Árvore dançando'), sticker('Peru fugindo')] }
const names = (search: string): string[] => filterPacks([natal], search).flatMap((p) => p.stickers.map((s) => s.name))

describe('filterPacks', () => {
  it('sem busca, tudo', () => {
    expect(names(' ')).toEqual(['Árvore dançando', 'Peru fugindo'])
  })

  it('acha pelo nome da figurinha, sem ligar para acento e maiúscula', () => {
    expect(names('ARVORE')).toEqual(['Árvore dançando'])
  })

  it('o nome do pacote traz o pacote todo', () => {
    expect(names('natal')).toHaveLength(2)
  })

  it('pacote sem nada que combine some', () => {
    expect(filterPacks([natal], 'gato')).toEqual([])
  })
})
