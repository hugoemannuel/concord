import { normalizeSearch } from '../../soundboard/lib/soundboardRules'
import type { StickerPack } from '../api/stickers'

// Portado de frontend/.../chat/lib/stickerPacks.ts: mudou lá, mude aqui.

const matcher = (search: string): ((name: string) => boolean) => {
  const query = normalizeSearch(search.trim())
  return (name) => normalizeSearch(name).includes(query)
}

/** De onde vem a figurinha de um pacote do app. */
export const APP_ORIGIN = 'da Salinha'

/** O que a busca acha em cada pacote do app; o nome do pacote ("natal") traz ele todo. */
export function filterPacks(packs: StickerPack[], search: string): StickerPack[] {
  const matches = matcher(search)
  return packs
    .map((pack) => (matches(pack.name) ? pack : { ...pack, stickers: pack.stickers.filter((s) => matches(s.name)) }))
    .filter((pack) => pack.stickers.length > 0)
}
