import { useLivePipStore } from '../store/livePipStore'
import { useLiveVideoSizeStore, type LiveVideoSize } from '../store/liveVideoSizeStore'

// De que camada a live precisa, pelo tamanho em que está na tela. O adaptiveStream
// do LiveKit faria isso, mas mede os <video> dele e aqui eles são nossos
// (lib/livekit.ts). A camada de baixo é 720p a 30 quadros: só vale numa imagem bem
// pequena (miniatura, faixa, live encolhida), onde não se notam nem os pixels nem os
// quadros a menos. Num palco comum a live segue na de cima, com os 60 quadros dela.
// Quem não tem a camada extra (AV1, H.265) manda a mesma imagem de sempre.

/** Lado menor da imagem (pixels da tela) até onde a camada de baixo basta. */
const SMALL_PX = 360
/** E de onde ela volta à de cima: a folga evita ficar trocando no limite. */
const BIG_PX = 432
/** Arrastar a borda não troca de camada a cada pixel: espera parar. */
export const LAYER_SETTLE_MS = 500

interface VideoBox {
  clientWidth: number
  clientHeight: number
  videoWidth: number
  videoHeight: number
}

/** Lado menor da imagem dentro da caixa (object-contain), em pixels da tela. */
export function pictureSide(el: VideoBox, pixelRatio: number): number {
  if (el.videoWidth === 0 || el.videoHeight === 0) return 0
  const scale = Math.min(el.clientWidth / el.videoWidth, el.clientHeight / el.videoHeight)
  return Math.round(Math.min(el.videoWidth, el.videoHeight) * scale * pixelRatio)
}

/** Lives pequenas em todos os lugares em que aparecem. `before`: as que já eram. */
export function smallLives(
  videos: Record<string, LiveVideoSize>,
  before: ReadonlySet<string>,
  pip: string | null
): Set<string> {
  const largest = new Map<string, number>()
  for (const { userId, side } of Object.values(videos)) {
    largest.set(userId, Math.max(side, largest.get(userId) ?? 0))
  }
  const isSmall = ([userId, side]: [string, number]): boolean =>
    side > 0 && userId !== pip && side <= (before.has(userId) ? BIG_PX : SMALL_PX)
  return new Set([...largest].filter(isSmall).map(([userId]) => userId))
}

const sameIds = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean =>
  a.size === b.size && [...a].every((id) => b.has(id))

/** Chama `onChange` quando muda quem está pequena, com o tamanho já parado. Devolve o unsubscribe. */
export function watchSmallLives(onChange: (userIds: ReadonlySet<string>) => void): () => void {
  let small: ReadonlySet<string> = new Set()
  let timer: ReturnType<typeof setTimeout> | undefined
  const settle = (): void => {
    const next = smallLives(
      useLiveVideoSizeStore.getState().videos,
      small,
      useLivePipStore.getState().userId
    )
    if (sameIds(next, small)) return
    small = next
    onChange(small)
  }
  const later = (): void => {
    clearTimeout(timer)
    timer = setTimeout(settle, LAYER_SETTLE_MS)
  }
  const stopSizes = useLiveVideoSizeStore.subscribe(later)
  const stopPip = useLivePipStore.subscribe(later)
  return () => {
    clearTimeout(timer)
    stopSizes()
    stopPip()
  }
}
