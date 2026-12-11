import { describe, expect, it } from 'vitest'
import type { TopUp } from '../api/creditos'
import {
  countdown,
  methodOptions,
  pendingDetail,
  pendingTitle,
  timeLeft,
  topUpMethod
} from './metodos'

const topUp: TopUp = {
  id: 'r1',
  provider: 'stripe_pix',
  amount_cents: 2500,
  status: 'pending',
  reason: '',
  method: 'pix',
  url: 'https://payments.stripe.com/qr/instructions/x',
  expires_at: '2026-12-05T12:30:00Z',
  created_at: '2026-12-05T12:00:00Z'
}
const now = Date.parse('2026-12-05T12:18:00Z')

describe('methodOptions', () => {
  it('Pix e Cartão com o Stripe, Cripto com a NOWPayments', () => {
    expect(methodOptions({ stripe: true, crypto: true })).toEqual(['pix', 'card', 'crypto'])
    expect(methodOptions({ stripe: true, crypto: false })).toEqual(['pix', 'card'])
    expect(methodOptions({ stripe: false, crypto: true })).toEqual(['crypto'])
    expect(methodOptions({ stripe: false, crypto: false })).toEqual([])
  })
})

describe('topUpMethod', () => {
  it('o meio da recarga; a página antiga (Pix e cartão) fica sem meio', () => {
    expect(topUpMethod(topUp)).toBe('pix')
    expect(topUpMethod({ ...topUp, provider: 'stripe', method: 'card' })).toBe('card')
    expect(topUpMethod({ ...topUp, provider: 'nowpayments', method: '' })).toBe('crypto')
    expect(topUpMethod({ ...topUp, provider: 'stripe', method: '' })).toBeNull()
  })
})

describe('linha de pagamento pendente', () => {
  it('"{método} · N pontos · R$ X"', () => {
    expect(pendingTitle(topUp)).toBe('Pix · 25 pontos · R$ 25,00')
    expect(pendingTitle({ ...topUp, provider: 'stripe', method: 'card' })).toBe(
      'Cartão · 25 pontos · R$ 25,00'
    )
    expect(pendingTitle({ ...topUp, provider: 'nowpayments', method: 'crypto' })).toBe(
      'Cripto · 25 pontos · R$ 25,00'
    )
    expect(pendingTitle({ ...topUp, provider: 'stripe', method: '' })).toBe(
      'Pix ou cartão · 25 pontos · R$ 25,00'
    )
  })

  it('quando expira e, no presente, para quem é', () => {
    expect(pendingDetail(topUp, now)).toBe('expira em 12 min')
    expect(pendingDetail({ ...topUp, gift_to: 'u2', gift_to_name: 'Ana' }, now)).toBe(
      'presente para Ana · expira em 12 min'
    )
  })

  it('prazo passado (a cripto ainda pode chegar) não diz "expira em"', () => {
    expect(pendingDetail(topUp, Date.parse('2026-12-05T13:00:00Z'))).toBe('')
    expect(pendingDetail({ ...topUp, gift_to: 'u2', gift_to_name: 'Ana' }, now + 3600e3)).toBe(
      'presente para Ana'
    )
  })
})

describe('tempo', () => {
  it('timeLeft arredonda para cima, em minutos e horas', () => {
    expect(timeLeft(30_000)).toBe('1 min')
    expect(timeLeft(12 * 60_000)).toBe('12 min')
    expect(timeLeft(11 * 60_000 + 1)).toBe('12 min')
    expect(timeLeft(60 * 60_000)).toBe('1 h')
    expect(timeLeft(65 * 60_000)).toBe('1 h 5 min')
  })

  it('countdown em m:ss (h:mm:ss passando de uma hora), nunca negativo', () => {
    expect(countdown(29 * 60_000 + 41_000)).toBe('29:41')
    expect(countdown(5_000)).toBe('0:05')
    expect(countdown(61 * 60_000 + 2_000)).toBe('1:01:02')
    expect(countdown(-1000)).toBe('0:00')
  })
})
