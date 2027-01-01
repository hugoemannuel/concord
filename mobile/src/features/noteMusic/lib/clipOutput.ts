import { createAudioPlayer } from 'expo-audio'

/** Abaixo das vozes, como no desktop: é uma música de fundo, não pode atropelar a conversa. */
const VOLUME = 0.6
/** Não carregou nesse tempo (rede ruim, arquivo apagado): desiste. */
export const LOAD_MS = 10_000

export interface ClipSource {
  src: string
  startMs: number
  lengthMs: number
}

interface Status {
  isLoaded?: boolean
  playing?: boolean
  currentTime?: number
  didJustFinish?: boolean
  error?: unknown
}

/** O pouco que o tocador precisa (o AudioPlayer do expo-audio cumpre). */
export interface ClipHandle {
  volume: number
  play: () => void
  seekTo: (seconds: number) => unknown
  remove: () => void
  addListener: (event: 'playbackStatusUpdate', fn: (status: Status) => void) => { remove: () => void }
}

const create = (uri: string): ClipHandle => createAudioPlayer({ uri }, { updateInterval: 200 }) as unknown as ClipHandle

/** Toca o pedaço pela saída do app. Devolve o "parar"; onEnd avisa uma vez, com `failed` quando não deu. Nunca lança. */
export function playSource(source: ClipSource, onEnd: (failed: boolean) => void, make = create): () => void {
  const endMs = source.startMs + source.lengthMs
  let player: ClipHandle | null = null
  let sub: { remove: () => void } | null = null
  let over = false
  let started = false
  const end = (failed: boolean): void => {
    if (over) return
    over = true
    clearTimeout(timer)
    sub?.remove()
    player?.remove()
    onEnd(failed)
  }
  const timer = setTimeout(() => end(true), LOAD_MS)

  const begin = (): void => {
    started = true
    clearTimeout(timer)
    if (source.startMs > 0) void player?.seekTo(source.startMs / 1000)
    player?.play()
  }
  const watch = (status: Status): void => {
    if (status.error) return end(true)
    if (status.isLoaded && !started) begin()
    if (status.didJustFinish || (started && (status.currentTime ?? 0) * 1000 >= endMs)) end(false)
  }
  try {
    player = make(source.src)
    player.volume = VOLUME
    sub = player.addListener('playbackStatusUpdate', watch)
  } catch {
    end(true)
  }
  return () => end(false)
}
