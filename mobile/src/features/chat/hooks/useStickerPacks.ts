import { useEffect, useState } from 'react'
import { fetchStickerPacks, type StickerPack } from '../api/stickers'

/** Os pacotes de figurinhas do app na temporada, em servidor, DM e grupo. */
export function useStickerPacks(enabled: boolean): StickerPack[] {
  const [packs, setPacks] = useState<StickerPack[]>([])
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    fetchStickerPacks()
      .then((loaded) => !cancelled && setPacks(loaded))
      // Sem rede ou servidor antigo (sem a rota): a aba segue só com as do servidor.
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [enabled])
  return packs
}
