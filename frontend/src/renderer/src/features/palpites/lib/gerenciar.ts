/**
 * O que quem abriu, quem transmite ou quem modera pode fazer num palpite
 * ativo (a seção "Gerenciar" do painel). Puro.
 */
import type { Palpite } from '../api/palpites'
import { canCancel, canManage } from './palpites'

/** O que quem pede pode fazer num palpite ativo. */
export interface ManageActions {
  lock: boolean
  resolve: boolean
  cancel: boolean
}

/**
 * Travar (aberto) e marcar resultado (manual): quem abriu ou transmite.
 * Cancelar: ver canCancel.
 */
export function manageActions(
  p: Palpite,
  myId: string | undefined,
  canModerate: boolean
): ManageActions {
  const controls = canManage(p, myId)
  return {
    lock: controls && p.status === 'open',
    resolve: controls && p.mode === 'manual',
    cancel: canCancel(p, myId, canModerate)
  }
}

export const hasManageAction = (a: ManageActions): boolean => a.lock || a.resolve || a.cancel
