import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { usePresenceActivityStore } from '../store/presenceActivityStore'
import { useActivityPrefsRepublish } from '../hooks/useActivityPrefsRepublish'

/**
 * Em atividade (só no Electron do Windows): liga a detecção de jogos do main
 * enquanto há login e repassa o jogo ao servidor, filtrado por
 * Configurações → Atividade (a lista de lá aprende o que roda, então a
 * detecção não depende do que está ligado).
 */
function GameActivityBridge(): null {
  const games = window.api?.games
  const loggedIn = useAuthStore((s) => Boolean(s.accessToken))
  const setDetected = usePresenceActivityStore((s) => s.setDetected)
  const publishMine = usePresenceActivityStore((s) => s.publishMine)
  useActivityPrefsRepublish(publishMine, Boolean(games) && loggedIn)

  useEffect(() => {
    if (!games) return
    if (!loggedIn) {
      games.watch(false)
      setDetected(null)
      return
    }
    const off = games.onChange(setDetected)
    games.watch(true)
    void games.current().then((game) => {
      if (game) setDetected(game)
    })
    return () => {
      off()
      games.watch(false)
    }
  }, [games, loggedIn, setDetected])

  return null
}

export default GameActivityBridge
