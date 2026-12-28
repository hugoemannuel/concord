// Porte do desktop (frontend/src/renderer/src/features/creditos/lib/transferir.ts).
/**
 * Regras e textos do presente enviado do próprio saldo ("Usar meus pontos")
 * e das duas formas de enviar. Qualquer ponto do saldo pode ser enviado,
 * venha de onde vier (ADR 0088). O servidor confere tudo de novo.
 */
import { newUuid } from '../../../shared/lib/uuid'
import type { CreditsView } from '../api/creditos'
import { amountError, blockedMessage, errorMessage } from './creditos'
import { formatPontos } from './pontos'

/** 1 ponto em centavos: o mínimo de um envio e a unidade (só pontos inteiros). */
const POINT = 100

export const OWN_LABEL = 'Usar meus pontos'
export const PAY_TITLE = 'Como você quer enviar?'
const INSUFFICIENT = 'Saldo insuficiente.'
const SEND_BLOCKED = 'Sua conta não pode enviar pontos.'
const GENERIC = 'Não deu para enviar agora. Tente de novo em instantes.'

/** O que dá para enviar: o saldo em pontos inteiros (a fração da cripto que chegou a menos fica). */
export function sendableCents(view: CreditsView): number {
  const cents = view.balance_cents
  return cents > 0 ? Math.floor(cents / POINT) * POINT : 0
}

/** "Você pode enviar até 10 pontos." */
export const sendableText = (view: CreditsView): string =>
  `Você pode enviar até ${formatPontos(sendableCents(view))}.`

/** Conta real com pelo menos 1 ponto para enviar. */
export function canSendOwn(view: CreditsView): boolean {
  return view.blocked === '' && sendableCents(view) >= POINT
}

export const buyLabel = (name: string): string => `Comprar pontos para ${name}`

export const confirmText = (cents: number, name: string): string =>
  `Enviar ${formatPontos(cents)} para ${name}? Não dá para desfazer.`

/** Uma forma de enviar o presente: se vale e, se não, por quê. */
export interface PayOption {
  enabled: boolean
  reason: string | null
}

const option = (reason: string | null): PayOption => ({ enabled: reason === null, reason })

/** "Usar meus pontos": conta real e o valor dentro do saldo. */
function ownReason(view: CreditsView, cents: number): string | null {
  if (view.blocked) return SEND_BLOCKED
  return cents <= sendableCents(view) ? null : INSUFFICIENT
}

/** "Comprar pontos para…": compra ligada, conta real e os limites da compra. */
function buyReason(view: CreditsView, cents: number): string | null {
  if (!view.enabled) return errorMessage('disabled')
  if (!view.can_top_up) return blockedMessage(view.blocked) || errorMessage('not_eligible')
  return amountError(cents, view.min_cents, view.max_cents)
}

/** As duas formas de enviar um presente desse valor. */
export function payOptions(view: CreditsView, cents: number): { own: PayOption; buy: PayOption } {
  return { own: option(ownReason(view, cents)), buy: option(buyReason(view, cents)) }
}

/** Para qual amigo e valor uma chave de envio foi gerada. */
export interface TransferKeyFor {
  friendId: string
  amountCents: number
}

/**
 * A chave do envio revisado: a mesma enquanto o amigo e o valor não mudam
 * (repetir não envia de novo); com outro amigo ou valor, uma nova.
 */
export function keyForReview(
  prev: { key: string; keyFor: TransferKeyFor | null },
  friendId: string,
  amountCents: number
): { key: string; keyFor: TransferKeyFor } {
  const same =
    prev.key !== '' && prev.keyFor?.friendId === friendId && prev.keyFor.amountCents === amountCents
  return { key: same ? prev.key : newUuid(), keyFor: { friendId, amountCents } }
}

const TRANSFER_ERRORS: Record<string, string> = {
  insufficient: INSUFFICIENT,
  not_eligible: SEND_BLOCKED,
  not_friend: errorMessage('not_friend'),
  recipient_not_eligible: errorMessage('recipient_not_eligible')
}

/** Texto do erro do envio (pelo `code` do servidor); sem código conhecido, o genérico. */
export function transferErrorMessage(code?: string): string {
  return (code && TRANSFER_ERRORS[code]) || GENERIC
}
