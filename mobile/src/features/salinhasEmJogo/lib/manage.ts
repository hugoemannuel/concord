import type { MatchView } from '../api/salinhas'
import { isCaptain, mySeat, type Viewer } from './matches'

export type ManageKind = 'cancel' | 'undo' | 'release'

/**
 * Pode remover a partida aberta: quem publicou ou quem gerencia o servidor que
 * publicou (spec, Cancelamento; o backend confere de novo).
 */
export function canCancel(match: MatchView, viewer: Viewer): boolean {
  if (match.status !== 'open') return false
  return match.created_by === viewer.userId || Boolean(viewer.manages?.includes(match.server.id))
}

/**
 * O que a pessoa pode desfazer na partida: cancelar, desfazer o aceite ou sair.
 * Quem tem lugar e não publicou cuida do próprio lugar; quem só gerencia o
 * servidor que publicou cancela.
 */
export function manageKind(match: MatchView, viewer: Viewer): ManageKind | null {
  const me = viewer.userId
  if (match.created_by === me) return 'cancel'
  if (mySeat(match, me)) return isCaptain(match, me) ? 'undo' : 'release'
  return canCancel(match, viewer) ? 'cancel' : null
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
