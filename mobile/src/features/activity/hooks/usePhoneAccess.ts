import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { phoneActivityPort } from '../lib/phoneActivityNative'

const read = (): boolean | null => phoneActivityPort()?.allowed() ?? null

/** O "Acesso ao uso" está liberado; confere de novo na volta dos ajustes. null = este APK não tem como ler a atividade. */
export function usePhoneAccess(): boolean | null {
  const [allowed, setAllowed] = useState(read)
  useEffect(() => {
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') setAllowed(read())
    })
    return () => app.remove()
  }, [])
  return allowed
}
