import { describe, expect, it } from 'vitest'
import type { CreditsEntry, CreditsView } from '../api/creditos'
import { entryLabel, errorMessage } from './creditos'
import {
  buyBackTo,
  canSendGift,
  friendName,
  giftAmountError,
  giftSentText,
  giftSummary
} from './presente'

const view: CreditsView = {
  enabled: true,
  providers: { stripe: true, crypto: false },
  can_top_up: true,
  blocked: '',
  balance_cents: 2500,
  min_cents: 500,
  max_cents: 100000,
  presets: [1000, 2500, 5000, 10000],
  entries: [],
  pending: []
}

const entry = (over: Partial<CreditsEntry>): CreditsEntry => ({
  id: 1,
  kind: 'transferencia_enviada',
  amount_cents: -1000,
  method: '',
  description: '',
  created_at: '2026-12-03T15:00:00Z',
  peer: { id: 'u2', username: 'bia', display_name: 'Bia' },
  message: '',
  ...over
})

describe('canSendGift', () => {
  it('comprando para o amigo: vale com a compra liberada, mesmo sem saldo', () => {
    expect(canSendGift(view)).toBe(true)
    expect(canSendGift({ ...view, balance_cents: 0 })).toBe(true)
  })
  it('do saldo: vale com pontos para enviar, mesmo com a compra desligada', () => {
    const off = { ...view, enabled: false, can_top_up: false, balance_cents: 0 }
    expect(canSendGift(off)).toBe(false)
    expect(canSendGift({ ...off, balance_cents: 1000 })).toBe(true)
    expect(canSendGift({ ...off, balance_cents: 50 })).toBe(false)
  })
  it('conta bloqueada: nem comprar nem enviar', () => {
    expect(canSendGift({ ...view, can_top_up: false, blocked: 'email' })).toBe(false)
  })
})

describe('giftAmountError', () => {
  it('sem pontos para enviar: os limites da compra, em pontos inteiros', () => {
    const none = { ...view, balance_cents: 0 }
    expect(giftAmountError(1000, none)).toBeNull()
    expect(giftAmountError(500, none)).toBeNull()
    expect(giftAmountError(100000, none)).toBeNull()
    const text = 'Escolha um número inteiro de 5 a 1.000 pontos.'
    expect(giftAmountError(null, none)).toBe(text)
    expect(giftAmountError(400, none)).toBe(text)
    expect(giftAmountError(100100, none)).toBe(text)
  })
  it('com pontos para enviar: de 1 ponto até o maior entre o saldo e a compra', () => {
    const own = { ...view, balance_cents: 1000 }
    expect(giftAmountError(100, own)).toBeNull()
    expect(giftAmountError(300, own)).toBeNull()
    expect(giftAmountError(100000, own)).toBeNull()
    expect(giftAmountError(null, own)).toBe('Escolha um número inteiro de 1 a 1.000 pontos.')
    const onlyOwn = { ...own, can_top_up: false }
    expect(giftAmountError(1000, onlyOwn)).toBeNull()
    expect(giftAmountError(1100, onlyOwn)).toBe('Escolha um número inteiro de 1 a 10 pontos.')
  })
})

describe('buyBackTo', () => {
  const both = { ...view, providers: { stripe: true, crypto: true } }
  it('da moeda à escolha do pagamento (dois provedores); senão, a como enviar', () => {
    expect(buyBackTo(both, 'coin')).toBe('method')
    expect(buyBackTo(both, 'method')).toBe('pay')
    expect(buyBackTo({ ...view, providers: { stripe: false, crypto: true } }, 'coin')).toBe('pay')
  })
  it('da espera, de novo a escolha do pagamento (a compra segue pendente na lista)', () => {
    expect(buyBackTo(view, 'waiting')).toBe('method')
  })
})

describe('textos', () => {
  it('resumo, sucesso e nome do amigo', () => {
    expect(giftSummary(2500, 'Bia')).toBe('Presente para Bia: 25 pontos · R$ 25,00')
    expect(giftSentText('Bia')).toBe('Presente enviado para Bia.')
    expect(friendName({ username: 'bia', display_name: 'Bia' })).toBe('Bia')
    expect(friendName({ username: 'bia', display_name: '' })).toBe('bia')
  })

  it('presente recusado (na compra e no envio do saldo)', () => {
    expect(errorMessage('not_friend')).toBe('Vocês precisam ser amigos para enviar um presente.')
    expect(errorMessage('recipient_not_eligible')).toBe('Essa conta ainda não pode receber pontos.')
  })
})

describe('extrato com a outra pessoa', () => {
  it('as formas de presente (as antigas, do saldo, também) leem como presente', () => {
    expect(entryLabel(entry({}))).toBe('Presente para Bia')
    expect(entryLabel(entry({ kind: 'transferencia_recebida', amount_cents: 1000 }))).toBe(
      'Presente de Bia'
    )
    expect(entryLabel(entry({ kind: 'presente', amount_cents: 1000, method: 'pix' }))).toBe(
      'Presente de Bia'
    )
  })

  it('conta excluída vira "alguém que saiu da Salinha"', () => {
    expect(entryLabel(entry({ peer: null }))).toBe('Presente para alguém que saiu da Salinha')
    expect(entryLabel(entry({ kind: 'presente', peer: null }))).toBe(
      'Presente de alguém que saiu da Salinha'
    )
  })
})
