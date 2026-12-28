import {
  loadMiniPlayerOffset,
  saveMiniPlayerOffset,
  type MiniPlayerOffset
} from '../../call/lib/miniPlayerPosition'

const KEY = 'concord:youtube-music-offset'
const HEADER = 40
/** O YouTube não deixa o player menor que isto. */
const MIN_HEIGHT = 200

/** Acima da miniatura da transmissão, que mora no mesmo canto. */
const DEFAULT_OFFSET: MiniPlayerOffset = { right: 16, bottom: 274 }

/** O tamanho do cartão antes de medir (o mesmo que as classes dele dão). */
export function youtubeCardSize(windowWidth: number): { width: number; height: number } {
  const width = Math.min(360, windowWidth - 16)
  return { width, height: HEADER + Math.max(MIN_HEIGHT, (width * 9) / 16) }
}

export const loadYouTubeCardOffset = (): MiniPlayerOffset => loadMiniPlayerOffset(KEY, DEFAULT_OFFSET)
export const saveYouTubeCardOffset = (offset: MiniPlayerOffset): void => saveMiniPlayerOffset(offset, KEY)
