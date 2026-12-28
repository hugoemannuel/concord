import { useScreenQualityStore } from '../store/screenQualityStore'
import type { CallMedia } from './callMedia'

/** A qualidade escolhida vale na próxima transmissão e, com uma no ar, na hora. Devolve o "desligar". */
export function bindScreenQuality(media: Pick<CallMedia, 'setScreenQuality'>, source = useScreenQualityStore): () => void {
  media.setScreenQuality(source.getState().quality)
  return source.subscribe((s, before) => {
    if (s.quality !== before.quality) media.setScreenQuality(s.quality)
  })
}
