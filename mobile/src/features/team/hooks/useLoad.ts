// Cópia do desktop (frontend/src/renderer/src/features/admin/hooks/useLoad.ts): mantenha os dois iguais.
import { useCallback, useEffect, useState } from 'react'
import { loadView, type LoadEntry, type LoadState } from '../lib/loadView'

export type { LoadState }

/**
 * Busca `load(key)` quando a chave muda (null = nada a buscar). `reload`
 * busca de novo mantendo o dado na tela (`busy` fica ligado até voltar).
 * `load` deve ser estável (função do módulo).
 */
export function useLoad<T>(
  load: (key: string) => Promise<T>,
  key: string | null
): { state: LoadState<T>; busy: boolean; reload: () => void } {
  const [entry, setEntry] = useState<LoadEntry<T> | null>(null)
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
  return { ...loadView(entry, key, version), reload }
}
