import { useEffect } from 'react'
import { useMusicStore } from '../store/musicStore'
import { useMusicWatching } from './useMusicWatching'

/**
 * Na tela do canal de voz em que estou: avisa se assisto ao vídeo do Maestro e, ao
 * sair dela, fecha o painel e o vídeo do palco (a música segue: useCallMusic).
 */
export function useVoiceChannelMusic(connectedHere: boolean, serverId: string | undefined): void {
  const closePanel = useMusicStore((s) => s.closePanel)
  const setStageVideo = useMusicStore((s) => s.setStageVideo)
  useMusicWatching(connectedHere ? serverId : null)

  useEffect(() => {
    if (!connectedHere) return
    return () => {
      closePanel()
      setStageVideo(false)
    }
  }, [connectedHere, closePanel, setStageVideo])
}
