import type { MusicItem } from '../api/music'
import { canSwap } from './music'

/** A minha música mais próxima, para cima (-1) ou para baixo (1): só dá para trocar de lugar com outra minha. */
export function swapTarget(queue: MusicItem[], index: number, direction: -1 | 1, meId: string | undefined): MusicItem | undefined {
  const others = direction === -1 ? queue.slice(0, index).reverse() : queue.slice(index + 1)
  return others.find((item) => canSwap(queue[index]!, item, meId))
}
