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

  const play = (uri: string, volume: number, onEnded?: () => void): void => {
    let handle: ClipHandle
    try {
      handle = make(uri)
    } catch {
      onEnded?.()
      return
    }
    const finish = (): void => {
      if (!active.has(handle)) return
      active.delete(handle)
      sub.remove()
      handle.remove()
      onEnded?.()
    }
    const sub = handle.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) finish()
    })
    active.set(handle, finish)
    try {
      handle.volume = volume
      handle.play()
    } catch {
      finish()
    }
  }

  const stopAll = (): void => [...active.values()].forEach((finish) => finish())

  return { play, stopAll }
}

export const clipPlayer = createClipPlayer((uri) => createAudioPlayer({ uri }) as unknown as ClipHandle)
