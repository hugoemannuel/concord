import { router } from 'expo-router'
import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { callController } from '../../call/lib/callRuntime'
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
  /** O id da partida com ação em andamento (trava os botões dela). */
  busy: string | null
  claim: (match: MatchView, side?: Side) => void
  accept: (match: MatchView, serverId: string) => void
  release: (match: MatchView) => Promise<void>
  undo: (match: MatchView) => Promise<void>
  cancel: (match: MatchView) => Promise<void>
  /** Tira alguém do time (quem lidera o lado). */
  kick: (match: MatchView, userId: string) => Promise<void>
  joinCall: (match: MatchView) => void
}

/** Entra na call da partida (quem é de fora entra como visitante) e abre a chamada. */
export function joinMatchCall(match: MatchView): void {
  callController
    .joinChannel({ id: match.channel_id, name: match.channel_name, serverId: match.server.id })
    .then(() => router.push('/chamada'))
    .catch((err: unknown) => showToast(errorText(err, 'Não foi possível entrar na call.'), 'error'))
}

/** Ações do painel e da partida: chamam a API, guardam o resultado e avisam. */
export function useMatchActions(): MatchActions {
  const [busy, setBusy] = useState<string | null>(null)
  const put = useSalinhasStore((s) => s.put)
  const loadOne = useSalinhasStore((s) => s.loadOne)

  const run = (match: MatchView, task: () => Promise<MatchView | void>, done: string): Promise<void> => {
    setBusy(match.id)
    return task()
      .then((view) => {
        if (view) put(view)
        else void loadOne(match.id)
        showToast(done)
      })
      .catch((err: unknown) => {
        showToast(errorText(err, 'Não deu certo. Tente de novo.'), 'error')
        void loadOne(match.id)
      })
      .finally(() => setBusy(null))
  }

  return {
    busy,
    claim: (match, side) => void run(match, () => claimSeat(match.id, side), 'Vaga sua. O link chegou na sua DM.'),
    accept: (match, serverId) => void run(match, () => acceptChallenge(match.id, serverId), 'Desafio aceito. O link chegou na sua DM.'),
    release: (match) => run(match, () => releaseSeat(match.id), 'Você saiu do time.'),
    undo: (match) => run(match, () => undoChallenge(match.id), 'Aceite desfeito.'),
    cancel: (match) => run(match, () => cancelMatch(match.id), 'Partida cancelada.'),
    kick: (match, userId) => run(match, () => kickFromTeam(match.id, userId), 'Pronto, a vaga voltou a ficar aberta.'),
    joinCall: joinMatchCall
  }
}
