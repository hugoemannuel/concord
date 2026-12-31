import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import type { PhoneAccess } from '../lib/phoneActivity'
import { phoneActivityPort } from '../lib/phoneActivityNative'

const read = (): PhoneAccess | null => phoneActivityPort()?.access() ?? null

/** O que o Android já liberou; confere de novo na volta dos ajustes. null = este APK não tem como ler a atividade. */
export function usePhoneAccess(): PhoneAccess | null {
  const [access, setAccess] = useState(read)
  useEffect(() => {
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') setAccess(read())
    })
    return () => app.remove()
  }, [])
  return access
}
