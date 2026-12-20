import { useEffect, useMemo } from 'react'
import type { MatchView } from '../api/salinhas'
import { useSalinhasStore } from '../store/salinhasStore'

const EMPTY: MatchView[] = []

/**
 * As listas abertas (vagas, desafios e as minhas), carregadas uma vez; o
 * salinhas:changed relê as listas já carregadas. Para a seção do servidor e a
 * coluna da Home.
 */
export function useOpenMatches(): MatchView[][] {
  const vagas = useSalinhasStore((s) => s.lists.vagas ?? EMPTY)
  const duelos = useSalinhasStore((s) => s.lists.duelo ?? EMPTY)
  const mine = useSalinhasStore((s) => s.lists.mine ?? EMPTY)
  const load = useSalinhasStore((s) => s.load)
  useEffect(() => {
    for (const tab of ['vagas', 'duelo', 'mine'] as const) {
      if (!useSalinhasStore.getState().lists[tab]) load(tab).catch(() => {})
    }
  }, [load])
  return useMemo(() => [mine, vagas, duelos], [mine, vagas, duelos])
}
