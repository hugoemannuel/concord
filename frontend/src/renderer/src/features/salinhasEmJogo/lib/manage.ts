import type { MatchView } from '../api/salinhas'
import { isCaptain, mySeat } from './matches'

export type ManageKind = 'cancel' | 'undo' | 'release'

/** O que a pessoa pode desfazer na partida: cancelar, desfazer o aceite ou sair. */
export function manageKind(match: MatchView, me: string | null): ManageKind | null {
  if (match.created_by === me) return 'cancel'
  if (!mySeat(match, me)) return null
  return isCaptain(match, me) ? 'undo' : 'release'
}

export const MANAGE_TEXT: Record<ManageKind, { label: string; title: string; body: string }> = {
  cancel: {
    label: 'Remover partida',
    title: 'Remover a partida?',
    body: 'Quem pegou lugar perde o acesso à call e recebe um aviso do Salinha Bot.'
  },
  undo: {
    label: 'Desfazer aceite',
    title: 'Desfazer o aceite do duelo?',
    body: 'Os lugares do seu servidor são liberados e o desafio volta a ficar aberto.'
  },
  release: {
    label: 'Sair do time',
    title: 'Sair do time?',
    body: 'Seu lugar fica livre para outra pessoa e o seu link para a call deixa de valer.'
  }
}
