import * as Notifications from 'expo-notifications'
import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

/** O Android deixa a Salinha avisar? Confere de novo na volta dos ajustes. null = ainda não sei. */
export function useAndroidPermission(): boolean | null {
  const [granted, setGranted] = useState<boolean | null>(null)
  useEffect(() => {
    let alive = true
    const check = (): void => {
      Notifications.getPermissionsAsync().then(
        (permission) => alive && setGranted(permission.granted),
        () => undefined
      )
    }
    check()
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') check()
    })
    return () => {
      alive = false
      app.remove()
    }
  }, [])
  return granted
}
