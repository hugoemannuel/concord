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
  it('só comprando para o amigo: vale com a compra liberada', () => {
    expect(canSendGift(view)).toBe(true)
    expect(canSendGift({ ...view, balance_cents: 0 })).toBe(true)
  })
  it('compra desligada ou conta bloqueada: o saldo não vira presente', () => {
    expect(canSendGift({ ...view, enabled: false, can_top_up: false })).toBe(false)
    expect(canSendGift({ ...view, can_top_up: false, blocked: 'email' })).toBe(false)
  })
})

describe('giftAmountError', () => {
  it('os limites da compra, em pontos inteiros', () => {
    expect(giftAmountError(1000, view)).toBeNull()
    expect(giftAmountError(500, view)).toBeNull()
    expect(giftAmountError(100000, view)).toBeNull()
    const text = 'Escolha um número inteiro de 5 a 1.000 pontos.'
    expect(giftAmountError(null, view)).toBe(text)
    expect(giftAmountError(400, view)).toBe(text)
    expect(giftAmountError(100100, view)).toBe(text)
  })
})

describe('buyBackTo', () => {
  const both = { ...view, providers: { stripe: true, crypto: true } }
  it('da moeda à escolha do pagamento (dois provedores); senão, ao formulário', () => {
    expect(buyBackTo(both, 'coin')).toBe('method')
    expect(buyBackTo(both, 'method')).toBe('form')
    expect(buyBackTo({ ...view, providers: { stripe: false, crypto: true } }, 'coin')).toBe('form')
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

  it('presente recusado na compra', () => {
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
