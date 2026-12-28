import { useIsFocused } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'

/**
 * Um número que sobe a cada `everyMs`: quem busca com ele como dependência se
 * atualiza. Com o app em segundo plano ou outra tela por cima, não gasta o servidor.
 */
export function useAutoRefresh(everyMs: number): { version: number; refresh: () => void } {
  const [version, setVersion] = useState(0)
  const onScreen = useIsFocused()
  const refresh = useCallback(() => setVersion((v) => v + 1), [])
  useEffect(() => {
    if (!onScreen) return
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refresh()
    }, everyMs)
    return () => clearInterval(timer)
  }, [everyMs, onScreen, refresh])
  return { version, refresh }
}
