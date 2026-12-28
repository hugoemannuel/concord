import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { NAME_VOTE_EVENT, type NameTally } from '../api/nameVote'
import { useNameVoteStore } from '../store/nameVoteStore'

/** Carrega a votação do nome depois do login e segue a contagem ao vivo (cada voto ou sugestão de alguém). */
export function useNameVoteSync(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  useEffect(() => {
    if (!signedIn) return
    void useNameVoteStore.getState().load()
    const off = onWsEvent((event) => {
      if (event.type === NAME_VOTE_EVENT) useNameVoteStore.getState().applyTally(event.payload as NameTally)
    })
    return () => {
      off()
      useNameVoteStore.getState().reset()
    }
  }, [signedIn])
}
