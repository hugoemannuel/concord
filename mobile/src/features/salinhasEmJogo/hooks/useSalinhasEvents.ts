import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { startSalinhasEvents } from '../lib/salinhasEvents'

/** Com a sessão aberta: as partidas carregadas seguem em dia e os avisos aparecem em qualquer tela. */
export function useSalinhasEvents(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  useEffect(() => (signedIn ? startSalinhasEvents() : undefined), [signedIn])
}
