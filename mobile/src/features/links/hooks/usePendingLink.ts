import { useRouter, useSegments } from 'expo-router'
import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { usePendingLinkStore } from '../store/pendingLinkStore'

/** Abre o link que esperava (convite, pedido de um programa...) assim que há uma conta e as telas dela existem. */
export function usePendingLink(): void {
  const router = useRouter()
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  // No instante em que a pessoa entra, a pilha ainda é a do login: um push ali se perderia.
  const group = useSegments()[0] as string | undefined
  const path = usePendingLinkStore((s) => s.path)
  const ready = signedIn && group !== undefined && group !== '(auth)'
  useEffect(() => {
    if (!ready || !path) return
    usePendingLinkStore.getState().clear()
    router.push(path as never)
  }, [ready, path, router])
}
