import { createAudioPlayer } from 'expo-audio'

/** O servidor aceita até 5 s pela duração declarada; um arquivo maior do que isso é cortado aqui. */
export const MAX_PROFILE_CLIP_MS = 5_500
/** Não carregou nesse tempo (rede ruim, arquivo apagado): toca o som padrão. */
export const CLIP_LOAD_MS = 3_000

interface Status {
  isLoaded?: boolean
  didJustFinish?: boolean
}

/** O pouco que o tocador precisa (o AudioPlayer do expo-audio cumpre). */
export interface ProfileClipHandle {
  volume: number
  play: () => void
  remove: () => void
  addListener: (event: 'playbackStatusUpdate', fn: (status: Status) => void) => { remove: () => void }
}

const create = (uri: string): ProfileClipHandle => createAudioPlayer({ uri }) as unknown as ProfileClipHandle

/** Toca o som do perfil. Resolve true quando começou e false quando não deu (quem chama toca o padrão). Nunca lança. */
export function playProfileClip(src: string, volume: number, make = create): Promise<boolean> {
  return new Promise((resolve) => {
    let player: ProfileClipHandle
    try {
      player = make(src)
    } catch {
      return resolve(false)
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    let sub: { remove: () => void } | undefined
    let over = false
    const end = (played: boolean): void => {
      if (over) return
      over = true
      clearTimeout(timer)
      sub?.remove()
      player.remove()
      resolve(played)
    }
    let started = false
    sub = player.addListener('playbackStatusUpdate', ({ isLoaded, didJustFinish }) => {
      if (isLoaded && !started) {
        started = true
        clearTimeout(timer)
        timer = setTimeout(() => end(true), MAX_PROFILE_CLIP_MS)
        resolve(true)
      }
      if (didJustFinish) end(true)
    })
    timer = setTimeout(() => end(false), CLIP_LOAD_MS)
    try {
      player.volume = volume
      player.play()
    } catch {
      end(false)
    }
  })
}
