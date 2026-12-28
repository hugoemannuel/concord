import { useCallback, useEffect, useState } from 'react'
import type { MatchTab, MatchView } from '../api/salinhas'
import { useSalinhasStore } from '../store/salinhasStore'

interface SalinhasList {
  /** null enquanto carrega. */
  list: MatchView[] | null
  failed: boolean
  /** Puxar para atualizar ou "Tentar de novo". */
  refresh: () => Promise<void>
}

/** A lista da aba, se a carga falhou e como pedir de novo. */
export function useSalinhasList(tab: MatchTab): SalinhasList {
  const list = useSalinhasStore((s) => s.lists[tab] ?? null)
  const load = useSalinhasStore((s) => s.load)
  // A aba que falhou: a falha de uma não aparece na outra.
  const [failedTab, setFailedTab] = useState<MatchTab | null>(null)

  const read = useCallback(() => {
    setFailedTab(null)
    return load(tab).catch(() => setFailedTab(tab))
  }, [tab, load])
  useEffect(() => {
    void read()
  }, [read])
  return { list, failed: failedTab === tab, refresh: read }
}
