import type { MicHandle } from './noiseSuppression'
import { watchLocalSpeaking } from './localSpeaking'
import { mergeLocalSpeaking, sameIds } from './voiceActivity'

// Quem está falando na chamada (o anel verde, `speakingIds` do callStore): os
// outros segundo o servidor (ActiveSpeakersChanged do LiveKit), eu pela
// detecção local do microfone da chamada. Ensurdecido não ouve ninguém, então
// não vê ninguém falando (só o próprio anel, de quem ainda fala com o microfone
// aberto). Só com o microfone mutado, continua vendo.

/** Quem aparece falando para mim: ensurdecido, só eu mesmo (se estiver falando). */
export function heardSpeakers(ids: string[], meId: string | null, deafened: boolean): string[] {
  return deafened ? ids.filter((id) => id === meId) : ids
}

/** Ensurdecido por mim ou pelo servidor (que não me manda o áudio de ninguém). */
export function isDeafened(
  call: { deafened: boolean; voiceStates: Record<string, { serverDeafened?: boolean }> },
  meId: string | null | undefined
): boolean {
  return call.deafened || Boolean(meId && call.voiceStates[meId]?.serverDeafened)
}

export interface CallSpeakingDeps {
  meId: () => string | null
  muted: () => boolean
  /** Ensurdecido por mim ou pelo servidor. */
  deafened: () => boolean
  /** Microfone da chamada; a detecção local segue a track dele. */
  mic: () => MicHandle | null
  current: () => string[]
  set: (speakingIds: string[]) => void
}

export interface CallSpeaking {
  /** Recalcula a lista (mudo, ensurdecer, servidor ou detecção local mudou). */
  publish: () => void
  setServerSpeakers: (userIds: string[]) => void
  /** (Re)inicia a detecção local na track do microfone da chamada. */
  start: () => void
  stop: () => void
  /** Fim da chamada: para a detecção e esquece o servidor (quem chama zera a lista). */
  reset: () => void
  /** Track que a detecção local observa (null = parada). */
  watchedTrack: () => MediaStreamTrack | null
}

export function createCallSpeaking(deps: CallSpeakingDeps): CallSpeaking {
  /** Quem está falando segundo o servidor. */
  let serverSpeakers: string[] = []
  /** Fala do próprio usuário detectada aqui; null = sem detecção local. */
  let localSpeaking: boolean | null = null
  /** Detecção local em andamento (identifica callbacks de uma já parada). */
  let watch: { track: MediaStreamTrack; stop: () => void } | null = null

  /**
   * Junta servidor (os outros) e detecção local (eu). Mudo nunca está
   * falando — nem quando a detecção local caiu e o servidor ainda me lista
   * (ele demora a perceber o mute).
   */
  const publish = (): void => {
    const local = deps.muted() ? false : localSpeaking
    const meId = deps.meId()
    const next = heardSpeakers(mergeLocalSpeaking(serverSpeakers, meId, local), meId, deps.deafened())
    if (!sameIds(deps.current(), next)) deps.set(next)
  }

  const stop = (): void => {
    watch?.stop()
    watch = null
    localSpeaking = null
  }

  const start = (): void => {
    stop()
    const mic = deps.mic()
    const track = mic?.stream.getAudioTracks()[0]
    if (!mic || !track) return
    const current = { track, stop: () => {} }
    watch = current
    localSpeaking = false
    current.stop = watchLocalSpeaking(mic, {
      onChange: (speaking) => {
        if (watch !== current) return
        localSpeaking = speaking
        publish()
      },
      onUnavailable: () => {
        if (watch !== current) return
        localSpeaking = null
        publish()
      }
    })
    publish()
  }

  return {
    publish,
    setServerSpeakers: (userIds) => {
      serverSpeakers = userIds
      publish()
    },
    start,
    stop,
    reset: () => {
      stop()
      serverSpeakers = []
    },
    watchedTrack: () => watch?.track ?? null
  }
}
