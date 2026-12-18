import { useEffect, useState } from 'react'
import type { MatchTab, MatchView } from '../api/salinhas'
import { useSalinhasStore } from '../store/salinhasStore'

/** A lista da aba (null enquanto carrega) e se a carga falhou. */
export function useSalinhasList(tab: MatchTab): { list: MatchView[] | null; failed: boolean } {
  const list = useSalinhasStore((s) => s.lists[tab] ?? null)
  const load = useSalinhasStore((s) => s.load)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setFailed(false)
    load(tab).catch(() => setFailed(true))
  }, [tab, load])
  return { list, failed }
}
