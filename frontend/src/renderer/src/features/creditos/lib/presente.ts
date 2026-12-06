/**
 * Regras e textos do presente: pontos comprados para um amigo (a recarga de
 * presente). Mandar do próprio saldo não existe mais: pontos não passam de
 * uma pessoa para outra. O servidor confere tudo de novo.
 */
import type { CreditsView } from '../api/creditos'
import { amountError } from './creditos'
import { methodOptions } from './metodos'
import { pontosEPreco } from './pontos'

/** O amigo escolhido, com o nome que a tela mostra. */
export interface PickedFriend {
  id: string
  name: string
}

/** A mensagem opcional do presente (a mesma regra do servidor). */
export const MESSAGE_MAX = 80

/** "Enviar presente": só com a compra liberada para a conta. */
export function canSendGift(view: CreditsView): boolean {
  return view.can_top_up
}

/** Erro dos pontos do presente: os limites da compra (pontos inteiros). */
export function giftAmountError(cents: number | null, view: CreditsView): string | null {
  return amountError(cents, view.min_cents, view.max_cents)
}

/**
 * O "Voltar" da compra do presente: da espera (a compra segue pendente) e
 * da moeda com mais de um meio, à escolha do pagamento; senão, ao formulário.
 */
export function buyBackTo(view: CreditsView, step: string): 'method' | 'form' {
  if (step === 'waiting') return 'method'
  return step === 'coin' && methodOptions(view.providers).length > 1 ? 'method' : 'form'
}

/** "Presente para Bia: 25 pontos · R$ 25,00". */
export const giftSummary = (cents: number, name: string): string =>
  `Presente para ${name}: ${pontosEPreco(cents)}`

export const giftSentText = (name: string): string => `Presente enviado para ${name}.`

/** Nome do amigo como a tela mostra: o de exibição, senão o usuário. */
export function friendName(u: { username: string; display_name?: string }): string {
  return u.display_name || u.username
}
