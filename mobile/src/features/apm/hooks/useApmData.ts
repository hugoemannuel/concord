// Cópia do desktop (frontend/src/renderer/src/features/apm/hooks/useApmData.ts): mantenha os dois iguais.
import { useEffect, useState } from 'react'
import {
  emptyEntry,
  failedEntry,
  loadedEntry,
  viewEntry,
  type ApmData,
  type DataEntry
} from '../lib/apmData'

export type { ApmData }

/**
 * Busca `load(query)` quando o período, o item ou a versão muda (null = nada a
 * buscar). O dado anterior fica na tela até o novo chegar. `load` deve ser
 * estável (função do módulo).
 */
export function useApmData<T>(
  load: (query: string) => Promise<T>,
  query: string | null,
  version: number
): ApmData<T> {
  const [entry, setEntry] = useState<DataEntry<T>>(emptyEntry)
  useEffect(() => {
    if (query === null) return
    let alive = true
    load(query).then(
      (data) => {
        if (alive) setEntry(loadedEntry(query, version, data, Date.now()))
      },
      () => {
        if (alive) setEntry((old) => failedEntry(old, query, version))
      }
    )
    return () => {
      alive = false
    }
  }, [load, query, version])
  return viewEntry(entry, query, version)
}
