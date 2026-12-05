import { createAudioPlayer } from 'expo-audio'

/** O pouco que o tocador precisa (o AudioPlayer do expo-audio cumpre). */
export interface ClipHandle {
  volume: number
  play: () => void
  remove: () => void
  addListener: (event: 'playbackStatusUpdate', fn: (status: { didJustFinish?: boolean }) => void) => { remove: () => void }
}

/**
 * Um tocador por som, descartado ao terminar: sons de pessoas diferentes se sobrepõem, como no desktop.
 * Nunca lança: falha de áudio não pode derrubar a chamada.
 */
export function createClipPlayer(make: (uri: string) => ClipHandle) {
  const active = new Map<ClipHandle, () => void>()

  /** `maxMs`: depois disso o som é descartado mesmo sem o fim (falhou ao carregar, rede caiu). */
  const play = (uri: string, volume: number, onEnded?: () => void, maxMs?: number): void => {
    let handle: ClipHandle
    try {
      handle = make(uri)
    } catch {
      onEnded?.()
      return
    }
    let limit: ReturnType<typeof setTimeout> | undefined
    const finish = (): void => {
      if (!active.has(handle)) return
      active.delete(handle)
      clearTimeout(limit)
      sub.remove()
      handle.remove()
      onEnded?.()
    }
    const sub = handle.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) finish()
    })
    active.set(handle, finish)
    if (maxMs) limit = setTimeout(finish, maxMs)
    try {
      handle.volume = volume
      handle.play()
    } catch {
      finish()
    }
  }

  const stopAll = (): void => [...active.values()].forEach((finish) => finish())

  const setVolume = (volume: number): void =>
    active.forEach((_, handle) => {
      try {
        handle.volume = volume
      } catch {
        // o som já pode ter sido liberado pelo sistema
      }
    })

  return { play, stopAll, setVolume }
}

export const clipPlayer = createClipPlayer((uri) => createAudioPlayer({ uri }) as unknown as ClipHandle)
