import { normalizeSearch } from '../../emojis/lib/baseEmojis'
import type { StickerPack } from '../api/stickers'

// Os pacotes de figurinhas do app (docs/adr/0124-pacote-de-figurinhas-de-natal.md):
// não são de servidor nenhum, e só o servidor sabe quais estão na temporada.

/** De onde vem a figurinha de um pacote do app. */
export const APP_ORIGIN = 'da Salinha'

/** O que a busca acha em cada pacote; o nome do pacote ("natal") traz ele todo. */
export function filterPacks(packs: StickerPack[], search: string): StickerPack[] {
  const query = normalizeSearch(search.trim())
  if (!query) return packs
  const matches = (name: string): boolean => normalizeSearch(name).includes(query)
  return packs
    .map((pack) => (matches(pack.name) ? pack : { ...pack, stickers: pack.stickers.filter((s) => matches(s.name)) }))
    .filter((pack) => pack.stickers.length > 0)
}
