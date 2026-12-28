import { useIsFocused } from 'expo-router'
import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

/** A pessoa está vendo esta tela agora: ela é a da frente e o app está aberto (não em segundo plano). */
export function useScreenSeen(): boolean {
  const focused = useIsFocused()
  const [active, setActive] = useState(() => AppState.currentState !== 'background')
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'))
    return () => sub.remove()
  }, [])
  return focused && active
}
