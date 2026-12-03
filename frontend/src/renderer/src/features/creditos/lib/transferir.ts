/** Regras e textos da transferência e do presente (o servidor confere tudo de novo). */
import type { CreditsView } from '../api/creditos'
import { errorMessage, formatBRL } from './creditos'

/** O amigo escolhido (transferência ou presente), com o nome que a tela mostra. */
export interface PickedFriend {
  id: string
  name: string
}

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

export const confirmText = (cents: number, name: string): string =>
  `Enviar ${formatBRL(cents)} para ${name}? Não dá para desfazer.`

export const sentText = (cents: number, name: string): string =>
  `${formatBRL(cents)} enviados para ${name}.`

export const balanceText = (cents: number): string => `Seu saldo: ${formatBRL(cents)}`

export const giftSentText = (name: string): string => `Presente enviado para ${name}.`

/** Título da janela de recarga: para mim ou presente. */
export const recargaTitle = (gift: boolean): string =>
  gift ? 'Dar de presente' : 'Adicionar créditos'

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
