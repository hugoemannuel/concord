import { createAudioPlayer, type AudioPlayer } from 'expo-audio'
import { useEffect, useRef, useState } from 'react'

/** Toca um áudio que ainda está só no aparelho (a prévia da gravação). O arquivo só abre no primeiro toque. */
export function useLocalAudio(uri: string) {
  const player = useRef<AudioPlayer | null>(null)
  const [state, setState] = useState({ playing: false, current: 0 })

  // Descartado ou enviado: para de tocar.
  useEffect(
    () => () => {
      player.current?.remove()
      player.current = null
    },
    [uri]
  )

  const open = (): AudioPlayer => {
    const p = createAudioPlayer({ uri })
    p.addListener('playbackStatusUpdate', (s) => {
      setState({ playing: s.playing, current: s.currentTime * 1000 })
      if (s.didJustFinish) {
        p.pause()
        void p.seekTo(0)
      }
    })
    player.current = p
    return p
  }

  const toggle = (): void => {
    const p = player.current ?? open()
    if (state.playing) p.pause()
    else p.play()
  }
  return { ...state, toggle }
}
