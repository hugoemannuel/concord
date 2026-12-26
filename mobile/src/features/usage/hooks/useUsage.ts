import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { startUsage } from '../lib/usageStart'

/** Conta o uso do app (só a contagem, docs/adr/0137) enquanto há conta logada. */
export function useUsage(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  useEffect(() => (signedIn ? startUsage() : undefined), [signedIn])
}
