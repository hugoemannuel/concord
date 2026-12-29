import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { useJoinFriendCall } from '../../call/hooks/useJoinFriendCall'
import {
  acceptChallenge,
  cancelMatch,
  claimSeat,
  kickFromTeam,
  releaseSeat,
  undoChallenge,
  type MatchView,
  type Side
} from '../api/salinhas'
import { errorText } from '../lib/errorText'
import { useSalinhasStore } from '../store/salinhasStore'

export interface MatchActions {
  /** O id da ação em andamento (trava os botões da partida). */
  busy: string | null
  claim: (match: MatchView, side?: Side) => void
  accept: (match: MatchView, serverId: string) => void
  release: (match: MatchView) => void
  undo: (match: MatchView) => void
  cancel: (match: MatchView) => void
  /** Tira alguém do time (quem lidera o lado). */
  kick: (match: MatchView, userId: string) => void
  joinCall: (match: MatchView) => void
}

/** Ações do painel e do detalhe: chamam a API, guardam o resultado e avisam. */
export function useMatchActions(): MatchActions {
  const [busy, setBusy] = useState<string | null>(null)
  const put = useSalinhasStore((s) => s.put)
  const loadOne = useSalinhasStore((s) => s.loadOne)
  const join = useJoinFriendCall()

  const run = (match: MatchView, task: () => Promise<MatchView | void>, done?: string): void => {
    setBusy(match.id)
    task()
      .then((view) => {
        if (view) put(view)
        else void loadOne(match.id)
        if (done) showToast.success(done)
      })
      .catch((err: unknown) => {
        showToast.error(errorText(err, 'Não deu certo. Tente de novo.'))
        void loadOne(match.id)
      })
      .finally(() => setBusy(null))
  }

  return {
    busy,
    claim: (match, side) =>
      run(
        match,
        () => claimSeat(match.id, side),
        match.audience === 'server' ? 'Você entrou no time.' : 'Vaga sua. O link chegou na sua DM.'
      ),
    accept: (match, serverId) =>
      run(
        match,
        () => acceptChallenge(match.id, serverId),
        'Desafio aceito. O link chegou na sua DM.'
      ),
    release: (match) => run(match, () => releaseSeat(match.id), 'Você saiu do time.'),
    undo: (match) => run(match, () => undoChallenge(match.id), 'Aceite desfeito.'),
    cancel: (match) => run(match, () => cancelMatch(match.id), 'Partida cancelada.'),
    kick: (match, userId) =>
      run(match, () => kickFromTeam(match.id, userId), 'Pronto, a vaga voltou a ficar aberta.'),
    joinCall: (match) => join({ serverId: match.server.id, channelId: match.channel_id })
  }
}
