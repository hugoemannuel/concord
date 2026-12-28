import { useEffect, useState } from 'react'

/** Puxar para atualizar: o giro só aparece quando a pessoa puxou, nunca na busca automática. */
export function usePullRefresh(busy: boolean, reload: () => void): { refreshing: boolean; onRefresh: () => void } {
  const [pulled, setPulled] = useState(false)
  useEffect(() => {
    if (!busy) setPulled(false)
  }, [busy])
  return {
    refreshing: pulled && busy,
    onRefresh: () => {
      setPulled(true)
      reload()
    }
  }
}
