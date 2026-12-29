import { useEffect, useState } from 'react'
import type { MatchView } from '../api/salinhas'
import { useSalinhasStore } from '../store/salinhasStore'

/** Partidas internas abertas do servidor, atualizadas por salinhas:changed. */
export function useServerMatches(
  serverId: string,
  refresh = 0
): { list: MatchView[] | null; failed: boolean } {
  const list = useSalinhasStore((s) => s.serverLists[serverId] ?? null)
  const loadServer = useSalinhasStore((s) => s.loadServer)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    setFailed(false)
    loadServer(serverId).catch(() => {
      if (active) setFailed(true)
    })
    return () => {
      active = false
    }
  }, [serverId, refresh, loadServer])
  return { list, failed }
}
