import { useCallback, useEffect, useRef, useState } from 'react'

export interface Loaded<T> {
  data: T | null
  failed: boolean
  reload: () => void
  /** Troca o que está na tela sem buscar de novo (depois de salvar). */
  setData: (data: T) => void
}

/**
 * Busca ao montar e quando `key` muda; a resposta de uma busca velha é
 * descartada. `key` null = ainda não há o que buscar.
 */
export function useLoad<T>(key: string | null, load: () => Promise<T>): Loaded<T> {
  const [state, setState] = useState<{ key: string | null; data: T | null; failed: boolean }>({
    key: null,
    data: null,
    failed: false
  })
  const latest = useRef(load)
  const run = useRef(0)
  useEffect(() => {
    latest.current = load
  })

  const reload = useCallback((): void => {
    const mine = ++run.current
    if (key === null) return
    latest.current().then(
      (data) => mine === run.current && setState({ key, data, failed: false }),
      () => mine === run.current && setState((s) => ({ key, data: s.key === key ? s.data : null, failed: true }))
    )
  }, [key])

  useEffect(() => {
    reload()
    return () => {
      run.current++
    }
  }, [reload])

  const setData = useCallback((data: T): void => setState({ key, data, failed: false }), [key])
  const fresh = state.key === key
  return { data: fresh ? state.data : null, failed: fresh && state.failed, reload, setData }
}
