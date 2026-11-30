import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { NAME_VOTE_EVENT, type NameTally } from '../api/nameVote'
import { useNameVoteStore } from '../store/nameVoteStore'

/** Contagem ao vivo: cada voto ou sugestão de alguém chega pelo WS. */
export function useNameVoteEvents(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    return onWsEvent((e) => {
      if (e.type === NAME_VOTE_EVENT) useNameVoteStore.getState().applyTally(e.payload as NameTally)
    })
  }, [enabled])
}
