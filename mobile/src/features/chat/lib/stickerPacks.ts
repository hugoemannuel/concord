import { normalizeSearch } from '../../soundboard/lib/soundboardRules'
import type { ServerSticker, StickerPack } from '../api/stickers'

// Portado de frontend/.../chat/lib/stickerPacks.ts: mudou lá, mude aqui.

const matcher = (search: string): ((name: string) => boolean) => {
  const query = normalizeSearch(search.trim())
  return (name) => normalizeSearch(name).includes(query)
}

/** As figurinhas do servidor que a busca acha (sem busca, todas). */
export function filterStickers(stickers: ServerSticker[], search: string): ServerSticker[] {
  const matches = matcher(search)
  return stickers.filter((s) => matches(s.name))
}

/** O que a busca acha em cada pacote do app; o nome do pacote ("natal") traz ele todo. */
export function filterPacks(packs: StickerPack[], search: string): StickerPack[] {
  const matches = matcher(search)
  return packs
    .map((pack) => (matches(pack.name) ? pack : { ...pack, stickers: filterStickers(pack.stickers, search) }))
    .filter((pack) => pack.stickers.length > 0)
}
