// Cópia do desktop (frontend/src/renderer/src/features/creditos/lib/presente.ts): mantenha os dois iguais.
/**
 * Regras e textos do presente: pontos comprados para um amigo (a recarga de
 * presente) ou enviados do próprio saldo (qualquer ponto dele, transferir.ts).
 * O servidor confere tudo de novo.
 */
import type { CreditsView } from '../api/creditos'
import { amountError } from './creditos'
import { methodOptions } from './metodos'
import { pontosEPreco } from './pontos'
import { canSendOwn, sendableCents } from './transferir'

/** O amigo escolhido, com o nome que a tela mostra. */
export interface PickedFriend {
  id: string
  name: string
}

/** A mensagem opcional do presente (a mesma regra do servidor). */
export const MESSAGE_MAX = 80

/** "Enviar presente": com a compra liberada ou com pontos para enviar do saldo. */
export function canSendGift(view: CreditsView): boolean {
  return view.can_top_up || canSendOwn(view)
}

/**
 * Erro dos pontos do presente (inteiros). Sem pontos para enviar, os limites
 * da compra; com eles, de 1 ponto até o maior entre o saldo e o teto da
 * compra (cada forma de enviar confere o seu limite no passo seguinte).
 */
export function giftAmountError(cents: number | null, view: CreditsView): string | null {
  if (!canSendOwn(view)) return amountError(cents, view.min_cents, view.max_cents)
  const max = Math.max(sendableCents(view), view.can_top_up ? view.max_cents : 0)
  return amountError(cents, 100, max)
}

/**
 * O "Voltar" da compra do presente: da espera (a compra segue pendente) e
 * da moeda com mais de um meio, à escolha do pagamento; senão, a "Como você
 * quer enviar?".
 */
export function buyBackTo(view: CreditsView, step: string): 'method' | 'pay' {
  if (step === 'waiting') return 'method'
  return step === 'coin' && methodOptions(view.providers).length > 1 ? 'method' : 'pay'
}

/** "Presente para Bia: 25 pontos · R$ 25,00". */
export const giftSummary = (cents: number, name: string): string =>
  `Presente para ${name}: ${pontosEPreco(cents)}`

export const giftSentText = (name: string): string => `Presente enviado para ${name}.`

/** Nome do amigo como a tela mostra: o de exibição, senão o usuário. */
export function friendName(u: { username: string; display_name?: string }): string {
  return u.display_name || u.username
}
