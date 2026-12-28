// Cópia do desktop (frontend/src/renderer/src/features/palpites/lib/gerenciar.ts): mantenha os dois iguais.
/**
 * O que quem abriu, quem transmite, quem palpitou ou quem modera pode fazer
 * num palpite ativo (a seção "Gerenciar" do painel). Puro.
 */
import type { Palpite } from '../api/palpites'
import { cancelAction } from './cancelamento'
import { canManage } from './palpites'

/** O que quem pede pode fazer num palpite ativo. */
export interface ManageActions {
  lock: boolean
  resolve: boolean
  cancel: boolean
  /** O cancelar vira "Pedir cancelamento" (travado: o outro lado aceita). */
  cancelRequest: boolean
}

/**
 * Travar (aberto) e marcar resultado (manual): quem abriu ou transmite.
 * Cancelar: ver cancelAction.
 */
export function manageActions(
  p: Palpite,
  myId: string | undefined,
  canModerate: boolean
): ManageActions {
  const controls = canManage(p, myId)
  const cancel = cancelAction(p, myId, canModerate)
  return {
    lock: controls && p.status === 'open',
    resolve: controls && p.mode === 'manual',
    cancel: cancel !== null,
    cancelRequest: cancel === 'request'
  }
}

export const hasManageAction = (a: ManageActions): boolean => a.lock || a.resolve || a.cancel
