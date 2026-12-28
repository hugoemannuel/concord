// Cópia do desktop (frontend/src/renderer/src/features/palpites/lib/cancelamento.ts): mantenha os dois iguais.
/**
 * Cancelar um palpite (a mesma regra do backend, internal/palpite/cancel.go):
 * aberto, quem abriu, quem transmite ou quem modera cancela direto; travado,
 * só quem modera sem ter palpitado cancela direto, e quem abriu, transmite ou
 * palpitou pede ao outro lado. Puro.
 */
import type { Palpite } from '../api/palpites'
import { canCancel, canManage } from './palpites'

export type CancelAction = 'direct' | 'request'

/** O que o botão de cancelar faz para quem pede (null = não aparece). */
export function cancelAction(
  p: Palpite,
  myId: string | undefined,
  canModerate: boolean
): CancelAction | null {
  if (!myId) return null
  if (p.status === 'open') return canCancel(p, myId, canModerate) ? 'direct' : null
  if (p.status !== 'locked') return null
  const staked = (p.my?.points ?? 0) > 0
  if (canModerate && !staked) return 'direct'
  if (p.cancel_request) return null
  return canManage(p, myId) || staked ? 'request' : null
}

/** A pessoa foi perguntada e ainda não respondeu (o chip da live fica em destaque). */
export const cancelAsksMe = (p: Palpite): boolean =>
  p.status === 'locked' && p.cancel_request?.mine === 'pending'

export interface CancelNotice {
  text: string
  /** Mostra "Aceitar" e "Recusar". */
  ask: boolean
}

/** O aviso do pedido de cancelamento para a pessoa (null = nenhum). */
export function cancelNotice(
  p: Palpite,
  myId: string | undefined,
  nameOf: (id: string) => string
): CancelNotice | null {
  if (p.status !== 'locked') return null
  const req = p.cancel_request
  if (req) {
    if (req.mine === 'requested' || (myId && req.by === myId)) {
      return {
        text: `Pedido de cancelamento enviado. Falta o outro lado aceitar (${req.accepted} de ${req.needed}).`,
        ask: false
      }
    }
    if (req.mine === 'pending') {
      return { text: `${nameOf(req.by)} pediu para cancelar o palpite.`, ask: true }
    }
    return { text: 'Cancelamento pedido. Aguardando o outro lado.', ask: false }
  }
  if (myId && p.cancel_refused?.by === myId) {
    return { text: 'O outro lado não aceitou cancelar.', ask: false }
  }
  return null
}

/** O aviso da sala vem sem o `mine`: do mesmo pedido, guarda o que havia. */
export function keepCancelMine(prev: Palpite, next: Palpite): Palpite {
  const req = next.cancel_request
  const old = prev.cancel_request
  if (!req || req.mine || !old?.mine || old.by !== req.by) return next
  return { ...next, cancel_request: { ...req, mine: old.mine } }
}
