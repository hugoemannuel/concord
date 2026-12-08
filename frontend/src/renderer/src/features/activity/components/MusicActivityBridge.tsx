import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { sanitizeDetectedTrack } from '../lib/listeningActivity'
import { useListeningStore } from '../store/listeningStore'
import { useActivityPrefsRepublish } from '../hooks/useActivityPrefsRepublish'

/**
 * Ouvindo (só no Electron, Windows e Linux): liga a detecção da música do main
 * enquanto há login e repassa a faixa ao servidor, filtrada por
 * Configurações → Atividade.
 */
function MusicActivityBridge(): null {
  const music = window.api?.music
  const loggedIn = useAuthStore((s) => Boolean(s.accessToken))
  const setDetected = useListeningStore((s) => s.setDetected)
  const publishMine = useListeningStore((s) => s.publishMine)
  useActivityPrefsRepublish(publishMine, Boolean(music) && loggedIn)

  useEffect(() => {
    if (!music) return
    if (!loggedIn) {
      music.watch(false)
      setDetected(null)
      return
    }
    const off = music.onChange((track) => setDetected(sanitizeDetectedTrack(track)))
    music.watch(true)
    void music.current().then((track) => {
      const detected = sanitizeDetectedTrack(track)
      if (detected) setDetected(detected)
    })
    return () => {
      off()
      music.watch(false)
    }
  }, [music, loggedIn, setDetected])

  return null
}

export default MusicActivityBridge
