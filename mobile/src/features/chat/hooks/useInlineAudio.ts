import { createAudioPlayer, type AudioPlayer } from 'expo-audio'
import { useEffect, useRef, useState } from 'react'
import { useMediaSrc } from './useMediaSrc'

/** Um áudio do chat por vez: tocar outro pausa o que estava tocando. */
let playing: AudioPlayer | null = null

function playOnly(player: AudioPlayer): void {
  if (playing && playing !== player) playing.pause()
  playing = player
  player.play()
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
 * depois toca e pausa, e volta ao começo quando acaba.
 */
export function useInlineAudio(attachmentId: string, directUrl?: string | null) {
  const [activated, setActivated] = useState(false)
  const { src, failed } = useMediaSrc(attachmentId, activated, directUrl)
  const player = useRef<AudioPlayer | null>(null)
  const [state, setState] = useState<InlineAudioState>(IDLE)

  useEffect(() => {
    if (!src) return
    const p = createAudioPlayer(src)
    player.current = p
    const sub = p.addListener('playbackStatusUpdate', (s) => {
      setState({ playing: s.playing, current: s.currentTime, duration: s.duration })
      if (s.didJustFinish) {
        p.pause()
        void p.seekTo(0)
      }
    })
    playOnly(p)
    return () => {
      sub.remove()
      if (playing === p) playing = null
      player.current = null
      p.remove()
    }
  }, [src])

  const toggle = (): void => {
    const p = player.current
    if (!p) return setActivated(true)
    if (p.playing) p.pause()
    else playOnly(p)
  }

  return { ...state, failed, loading: activated && !src && !failed, toggle }
}
