import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Um número que sobe a cada `everyMs` (null = parado): quem busca com ele como
 * dependência se atualiza. Com a janela escondida não gasta o servidor; ao
 * voltar, atualiza se já passou da hora.
 */
export function useAutoRefresh(everyMs: number | null): { version: number; refresh: () => void } {
  const [version, setVersion] = useState(0)
  const last = useRef(0)
  const refresh = useCallback(() => {
    last.current = Date.now()
    setVersion((v) => v + 1)
  }, [])
  useEffect(() => {
    if (everyMs === null) return
    last.current = Date.now()
    const onTime = (): void => {
      const due = Date.now() - last.current >= everyMs - 1000
      if (due && document.visibilityState === 'visible') refresh()
    }
    const id = window.setInterval(onTime, everyMs)
    document.addEventListener('visibilitychange', onTime)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onTime)
    }
  }, [everyMs, refresh])
  return { version, refresh }
}
