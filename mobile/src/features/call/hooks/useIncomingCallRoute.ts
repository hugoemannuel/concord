import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useIncomingCallStore } from '../store/incomingCallStore'

/** O servidor para o toque em 45 s; se o aviso dele se perder, a tela de atender não fica aberta para sempre. */
const RING_LIMIT_MS = 60_000

/** Quando uma chamada começa a tocar, abre a tela de atender (uma vez por chamada). */
export function useIncomingCallRoute(): void {
  const router = useRouter()
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  const callId = useIncomingCallStore((s) => s.call?.callId)

  useEffect(() => {
    if (signedIn && callId) router.push('/chamada-recebida')
  }, [signedIn, callId, router])

  useEffect(() => {
    if (!callId) return
    const timer = setTimeout(() => useIncomingCallStore.getState().clear(), RING_LIMIT_MS)
    return () => clearTimeout(timer)
  }, [callId])
}
