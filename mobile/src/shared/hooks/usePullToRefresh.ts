import { useCallback, useState } from 'react'

/** Puxar para atualizar: a bolinha gira até a busca terminar (quem mostra o erro é a tela). */
export function usePullToRefresh(load: () => Promise<unknown>): { refreshing: boolean; onRefresh: () => void } {
  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void load()
      .catch(() => {})
      .finally(() => setRefreshing(false))
  }, [load])
  return { refreshing, onRefresh }
}
