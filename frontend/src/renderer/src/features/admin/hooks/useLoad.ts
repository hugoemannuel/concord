import { useCallback, useEffect, useState } from 'react'

export type LoadState<T> =
  { status: 'loading' } | { status: 'error'; error: unknown } | { status: 'ready'; data: T }

const LOADING = { status: 'loading' } as const

interface Entry<T> {
  key: string
  version: number
  state: LoadState<T>
}

/**
 * Busca `load(key)` quando a chave muda (null = nada a buscar). `reload`
 * busca de novo mantendo o dado na tela (`busy` fica ligado até voltar).
 * `load` deve ser estável (função do módulo).
 */
export function useLoad<T>(
  load: (key: string) => Promise<T>,
  key: string | null
): { state: LoadState<T>; busy: boolean; reload: () => void } {
  const [entry, setEntry] = useState<Entry<T> | null>(null)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (key === null) return
    let cancelled = false
    const done = (state: LoadState<T>): void => {
      if (!cancelled) setEntry({ key, version, state })
    }
    load(key).then(
      (data) => done({ status: 'ready', data }),
      (error: unknown) => done({ status: 'error', error })
    )
    return () => {
      cancelled = true
    }
  }, [load, key, version])
  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const fresh = entry !== null && entry.key === key
  return {
    state: fresh ? entry.state : LOADING,
    busy: key !== null && !(fresh && entry.version === version),
    reload
  }
}
