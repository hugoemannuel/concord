import { useEffect, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { voteMsLeft, voteView, type BallotState, type CastigoVote } from '../lib/castigo'
import { CASTIGO_COPY, castigoErrorMessage } from '../lib/castigoCopy'
import { useCastigoStore } from '../store/castigoStore'

// Adaptado do desktop (frontend/src/renderer/src/features/castigo/hooks/useCastigoVote.ts). Mudou lá, mude aqui.

/** Quanto tempo o resultado da votação fica na tela. */
const RESULT_MS = 4_000

export interface CastigoVoteState {
  vote: CastigoVote | null
  ballot: BallotState
  isTarget: boolean
  busy: boolean
  cast: (yes: boolean) => Promise<void>
}

/** A votação de castigo da call em que estou (some depois do resultado, ou se passar do prazo sem aviso). */
export function useCastigoVote(callId: string | null): CastigoVoteState {
  const vote = useCastigoStore((s) => (callId ? (s.votes[callId] ?? null) : null))
  const meId = useAuthStore((s) => s.user?.id)
  const [busy, setBusy] = useState(false)
  const view = voteView(vote, meId)
  const closed = view.closed
  useEffect(() => {
    if (!vote) return
    const wait = closed ? RESULT_MS : voteMsLeft(vote, Date.now()) + RESULT_MS
    const t = setTimeout(() => useCastigoStore.getState().dropVote(vote.call_id), wait)
    return () => clearTimeout(t)
  }, [closed, vote])
  const cast = async (yes: boolean): Promise<void> => {
    if (!vote) return
    setBusy(true)
    try {
      await useCastigoStore.getState().cast(vote, yes)
    } catch (err) {
      showToast(castigoErrorMessage(err, CASTIGO_COPY.ballotFailed), 'error')
    } finally {
      setBusy(false)
    }
  }
  return { vote, ballot: view.ballot, isTarget: view.isTarget, busy, cast }
}
