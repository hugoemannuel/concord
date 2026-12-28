import { useEffect, useState } from 'react'
import { onRealtimeReconnect } from '../api/realtime'
import { useNetworkStore } from '../store/networkStore'

/**
 * A imagem que não carregou: `broken` até trocar de endereço ou até a conexão voltar, quando ela é pedida de novo.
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
    const stopRealtime = onRealtimeReconnect(retry)
    return () => {
      stopNetwork()
      stopRealtime()
    }
  }, [broken])

  return { broken, onError: () => setFailed(src) }
}
