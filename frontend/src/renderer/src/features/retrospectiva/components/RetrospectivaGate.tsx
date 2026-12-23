import { lazy, Suspense, useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useIncomingCallStore } from '../../call/store/incomingCallStore'
import { hasAccount } from '../../guests/lib/guestSession'
import { useGuestSessionStore } from '../../guests/store/guestSessionStore'
import { useRetrospectivaStore } from '../store/retrospectivaStore'

/** As telas, as fontes e o CSS só baixam quando alguém abre. */
const Historia = lazy(() => import('./Historia'))

/** O app fica aberto por dias: de tempos em tempos, pergunta se já abriu (ou fechou). */
const CHECK_MS = 30 * 60_000

/** Sabe se a retrospectiva está aberta (só para quem tem conta) e a mostra por cima do app. */
function RetrospectivaGate(): React.JSX.Element | null {
  const accessToken = useAuthStore((s) => s.accessToken)
  const anonymous = useGuestSessionStore((s) => s.anonymous)
  const account = hasAccount(accessToken, anonymous)
  const { story, year, hide } = useRetrospectivaStore()

  useEffect(() => {
    const { check, reset } = useRetrospectivaStore.getState()
    if (!account) return reset()
    void check()
    const timer = window.setInterval(() => void check(), CHECK_MS)
    return () => window.clearInterval(timer)
  }, [account])

  // Tocou uma chamada: atender vem antes da história, que cobriria o toque.
  useEffect(() => useIncomingCallStore.subscribe((s) => s.call && hide()), [hide])

  if (!story) return null
  return (
    <Suspense fallback={null}>
      <Historia story={story} year={year} onClose={hide} />
    </Suspense>
  )
}

export default RetrospectivaGate
