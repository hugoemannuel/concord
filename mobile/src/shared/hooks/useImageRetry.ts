import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { useNetworkStore } from '../store/networkStore'

/**
 * A imagem que não carregou: `broken` até trocar de endereço. É pedida de novo quando a rede volta e quando a pessoa volta
 * ao app (o servidor pode ter ficado fora com a rede de pé).
 */
export function useImageRetry(src: string | null): { broken: boolean; onError: () => void } {
  const [failed, setFailed] = useState<string | null>(null)
  const broken = src !== null && failed === src

  useEffect(() => {
    if (!broken) return
    const retry = (): void => setFailed(null)
    const stopNetwork = useNetworkStore.subscribe((now, before) => {
      if (now.online && !before.online) retry()
    })
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') retry()
    })
    return () => {
      stopNetwork()
      app.remove()
    }
  }, [broken])

  return { broken, onError: () => setFailed(src) }
}
