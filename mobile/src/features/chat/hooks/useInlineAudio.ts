import { createAudioPlayer, type AudioPlayer } from 'expo-audio'
import { useEffect, useRef, useState } from 'react'
import { claimSoloAudio } from '../../../shared/lib/soloAudio'
import { useMediaSrc } from './useMediaSrc'

/** Um áudio por vez: tocar outro (ou a música de uma nota) pausa o que estava tocando. Devolve o "terminei". */
function playOnly(player: AudioPlayer): () => void {
  const release = claimSoloAudio(() => player.pause())
  player.play()
  return release
}

interface InlineAudioState {
  playing: boolean
  /** Posição e duração em segundos (NaN até o arquivo carregar). */
  current: number
  duration: number
}

const IDLE: InlineAudioState = { playing: false, current: 0, duration: NaN }

/**
 * Tocador de um áudio do chat: nada é baixado até o primeiro toque (como o <audio preload="none"> do desktop);
 * depois toca, pausa e pula, e volta ao começo quando acaba. Se o arquivo falhar no meio (endereço vencido), tenta
 * mais uma vez do mesmo ponto.
 */
export function useInlineAudio(attachmentId: string, directUrl?: string | null) {
  const [activated, setActivated] = useState(false)
  const { src, failed, onError, retry } = useMediaSrc(attachmentId, activated, directUrl)
  const player = useRef<AudioPlayer | null>(null)
  const release = useRef<() => void>(() => {})
  const [state, setState] = useState<InlineAudioState>(IDLE)
  /** Ponto pedido antes de o arquivo carregar (ou de onde continuar depois de uma falha). */
  const startAt = useRef(0)

  useEffect(() => {
    if (!src) return
    const p = createAudioPlayer(src)
    player.current = p
    let last = 0
    const sub = p.addListener('playbackStatusUpdate', (s) => {
      if (s.error) {
        startAt.current = last || startAt.current
        return onError()
      }
      last = s.currentTime
      if (s.isLoaded && startAt.current > 0) {
        void p.seekTo(startAt.current)
        startAt.current = 0
      }
      // Enquanto o ponto pedido não vale, a barra fica nele.
      setState({ playing: s.playing, current: startAt.current || s.currentTime, duration: s.duration })
      if (s.didJustFinish) {
        p.pause()
        void p.seekTo(0)
      }
    })
    release.current = playOnly(p)
    return () => {
      sub.remove()
      release.current()
      player.current = null
      p.remove()
    }
  }, [src, onError])

  const toggle = (): void => {
    const p = player.current
    if (!p) return setActivated(true)
    if (p.playing) p.pause()
    else release.current = playOnly(p)
  }

  const seek = (seconds: number): void => {
    setState((s) => ({ ...s, current: seconds }))
    if (player.current) void player.current.seekTo(seconds)
    else {
      startAt.current = seconds
      setActivated(true)
    }
  }

  return { ...state, failed, loading: activated && !src && !failed, toggle, seek, retry }
}
