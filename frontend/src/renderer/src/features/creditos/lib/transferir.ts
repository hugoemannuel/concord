/**
 * Regras e textos do presente: enviado do saldo (a transferência do servidor)
 * ou comprado para o amigo (a recarga de presente). O servidor confere tudo
 * de novo.
 */
import type { CreditsView } from '../api/creditos'
import { amountError, blockedMessage, errorMessage, formatBRL } from './creditos'
import { methodOptions } from './metodos'

/** O amigo escolhido (transferência ou presente), com o nome que a tela mostra. */
export interface PickedFriend {
  id: string
  name: string
}

/** A mensagem opcional do presente (a mesma regra do servidor). */
export const MESSAGE_MAX = 80

/** Mínimo de uma transferência quando o servidor ainda não mandou (R$ 1). */
const DEFAULT_MIN = 100

export function transferMin(view: CreditsView): number {
  return view.transfer_min_cents ?? DEFAULT_MIN
}

const reais = (cents: number): string => formatBRL(cents).replace(/,00$/, '')

/** Erro do valor: abaixo do mínimo (ou ilegível) ou acima do saldo. */
export function transferAmountError(
  cents: number | null,
  min: number,
  balance: number
): string | null {
  if (cents === null || cents < min) return `O mínimo é ${reais(min)}.`
  if (cents > balance) return 'Saldo insuficiente.'
  return null
}

/** Conta real com saldo de pelo menos o mínimo (vale com a recarga desligada). */
export function canTransfer(view: CreditsView): boolean {
  return view.blocked === '' && view.balance_cents >= transferMin(view)
}

/** "Enviar presente": com saldo para enviar ou com a recarga ligada para comprar. */
export function canSendGift(view: CreditsView): boolean {
  return canTransfer(view) || view.can_top_up
}

/** Erro do valor do presente: só o mínimo (o teto depende de como paga, no passo seguinte). */
export function giftAmountError(cents: number | null, min: number): string | null {
  if (cents === null || cents < min) return `O mínimo é ${reais(min)}.`
  return null
}

/** Uma forma de pagar o presente: se vale e, se não, por quê. */
export interface PayOption {
  enabled: boolean
  reason: string | null
}

const option = (reason: string | null): PayOption => ({ enabled: reason === null, reason })

/** "Usar meus créditos": de R$ 1 até o saldo, conta real. */
function ownReason(view: CreditsView, cents: number): string | null {
  const invalid = transferAmountError(cents, transferMin(view), view.balance_cents)
  if (invalid) return invalid
  return view.blocked ? blockedMessage(view.blocked) : null
}

/** "Comprar créditos para…": recarga ligada, conta real e os limites da recarga. */
function buyReason(view: CreditsView, cents: number): string | null {
  if (!view.enabled) return errorMessage('disabled')
  if (!view.can_top_up) return blockedMessage(view.blocked) || errorMessage('not_eligible')
  return amountError(cents, view.min_cents, view.max_cents)
}

/** As duas formas de enviar um presente desse valor. */
export function payOptions(view: CreditsView, cents: number): { own: PayOption; buy: PayOption } {
  return { own: option(ownReason(view, cents)), buy: option(buyReason(view, cents)) }
}

/**
 * O "Voltar" da compra do presente: da espera (a recarga segue pendente) e
 * da moeda com mais de um meio, à escolha do pagamento; senão, a "Como você
 * quer enviar?".
 */
export function buyBackTo(view: CreditsView, step: string): 'method' | 'pay' {
  if (step === 'waiting') return 'method'
  return step === 'coin' && methodOptions(view.providers).length > 1 ? 'method' : 'pay'
}

export const PAY_TITLE = 'Como você quer enviar?'

export const buyLabel = (name: string): string => `Comprar créditos para ${name}`

export const confirmText = (cents: number, name: string): string =>
  `Enviar ${formatBRL(cents)} para ${name}? Não dá para desfazer.`

export const balanceText = (cents: number): string => `Seu saldo: ${formatBRL(cents)}`

export const giftSentText = (name: string): string => `Presente enviado para ${name}.`

/** Nome do amigo como a tela mostra: o de exibição, senão o usuário. */
export function friendName(u: { username: string; display_name?: string }): string {
  return u.display_name || u.username
}

/** Chave de repetição de um envio: a mesma em toda tentativa do mesmo envio. */
export function newTransferKey(): string {
  return crypto.randomUUID()
}

/** Para qual amigo e valor uma chave de transferência foi gerada. */
export interface TransferKeyFor {
  friendId: string
  amountCents: number
}

/**
 * A chave do envio revisado: a mesma enquanto o amigo e o valor não mudam
 * (repetir não transfere de novo); com outro amigo ou valor, uma nova.
 */
export function keyForReview(
  prev: { key: string; keyFor: TransferKeyFor | null },
  friendId: string,
  amountCents: number
): { key: string; keyFor: TransferKeyFor } {
  const same =
    prev.key !== '' && prev.keyFor?.friendId === friendId && prev.keyFor.amountCents === amountCents
  return { key: same ? prev.key : newTransferKey(), keyFor: { friendId, amountCents } }
}

const GENERIC = 'Não deu para enviar agora. Tente de novo em instantes.'
const KNOWN = new Set(['not_friend', 'insufficient', 'recipient_not_eligible', 'not_eligible'])

/** Texto do erro da transferência (pelo `code` do servidor). */
export function transferErrorMessage(code?: string): string {
  return code && KNOWN.has(code) ? errorMessage(code) : GENERIC
}
