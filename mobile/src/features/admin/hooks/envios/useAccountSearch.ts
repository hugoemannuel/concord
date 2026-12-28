// Cópia do desktop (frontend/src/renderer/src/features/admin/hooks/envios/useAccountSearch.ts): mantenha os dois iguais.
import { useEffect, useState } from 'react'
import { searchComunicadoAccounts, type ComunicadoAccount } from '../../api/envios/comunicados'

/** Espera a pessoa parar de digitar antes de buscar. */
export const SEARCH_DELAY_MS = 300
/** A partir de quantas letras busca. */
export const SEARCH_MIN = 2

export interface AccountSearch {
  query: string
  setQuery(q: string): void
  results: ComunicadoAccount[]
  loading: boolean
}

/** A busca de contas para mandar só a algumas pessoas. */
export function useAccountSearch(): AccountSearch {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ComunicadoAccount[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const q = query.trim()
    if (q.length < SEARCH_MIN) {
      setResults([])
      setLoading(false)
      return
    }
    let stale = false
    setLoading(true)
    const timer = setTimeout(() => {
      searchComunicadoAccounts(q)
        .then((list) => !stale && setResults(list))
        .catch(() => !stale && setResults([]))
        .finally(() => !stale && setLoading(false))
    }, SEARCH_DELAY_MS)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [query])

  return { query, setQuery, results, loading }
}
