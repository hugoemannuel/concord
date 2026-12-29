// Cópia do desktop (frontend/src/renderer/src/features/creditos/lib/metodos.ts): mantenha os dois iguais.
/** Os meios de recarga (Pix, Cartão, Cripto), a linha de pagamento pendente e o tempo que falta. */
import type { CreditsView, PayMethod, TopUp } from '../api/creditos'
import { pontosEPreco } from './pontos'

export const METHOD_LABEL: Record<PayMethod, string> = {
  pix: 'Pix',
  card: 'Cartão',
  crypto: 'Cripto'
}

/** A recarga da página antiga do Stripe (Pix e cartão), criada antes da escolha do meio. */
const HOSTED_LABEL = 'Pix ou cartão'

/** Os meios ligados: Pix e Cartão vêm com o Stripe; Cripto, com a NOWPayments. */
export function methodOptions(p: CreditsView['providers']): PayMethod[] {
  const out: PayMethod[] = []
  if (p.stripe) out.push('pix', 'card')
  if (p.crypto) out.push('crypto')
  return out
}

/** O meio de uma recarga; null = a página antiga do Stripe (Pix e cartão). */
export function topUpMethod(t: TopUp): PayMethod | null {
  if (t.provider === 'nowpayments') return 'crypto'
  if (t.provider === 'stripe_pix') return 'pix'
  return t.method === 'card' ? 'card' : null
}

/** "Pix · 25 pontos · R$ 25,00". */
export function pendingTitle(t: TopUp): string {
  const m = topUpMethod(t)
  return `${m ? METHOD_LABEL[m] : HOSTED_LABEL} · ${pontosEPreco(t.amount_cents)}`
}

/** "presente para Ana · expira em 12 min"; o prazo some quando já passou. */
export function pendingDetail(t: TopUp, now: number): string {
  const parts: string[] = []
  if (t.gift_to && t.gift_to_name) parts.push(`presente para ${t.gift_to_name}`)
  const left = Date.parse(t.expires_at) - now
  if (left > 0) parts.push(`expira em ${timeLeft(left)}`)
  return parts.join(' · ')
}

/** Tempo que falta, arredondado para cima: "1 min", "12 min", "1 h", "1 h 5 min". */
export function timeLeft(ms: number): string {
  const total = Math.max(1, Math.ceil(ms / 60_000))
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

const two = (n: number): string => String(n).padStart(2, '0')

/** Contagem regressiva: "29:41", "1:01:02"; o que passou fica "0:00". */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`
}

/** O aviso da cripto, curto, na lista de pendentes. */
export const CRYPTO_SHORT = 'Envie o valor mais a taxa de rede: o que conta é o que chega.'
export const CANCEL_CONFIRM = 'Cancelar este pagamento? Se você já pagou, o saldo ainda entra.'
export const CANCEL_ERROR = 'Não deu para cancelar agora. Tente de novo em instantes.'
