import { describe, expect, it } from 'vitest'
import type { CreditsEntry, CreditsView } from '../api/creditos'
import { entryLabel, errorMessage } from './creditos'
import {
  balanceText,
  buyLabel,
  canSendGift,
  canTransfer,
  confirmText,
  friendName,
  giftAmountError,
  giftSentText,
  keyForReview,
  newTransferKey,
  payOptions,
  PAY_TITLE,
  transferAmountError,
  transferErrorMessage,
  transferMin
} from './transferir'

const view: CreditsView = {
  enabled: true,
  providers: { stripe: true, crypto: false },
  can_top_up: true,
  blocked: '',
  balance_cents: 2500,
  min_cents: 500,
  max_cents: 100000,
  presets: [1000, 2500, 5000, 10000],
  transfer_min_cents: 100,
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

describe('transferência: valor', () => {
  it('de R$ 1 até o saldo', () => {
    expect(transferAmountError(100, 100, 2500)).toBeNull()
    expect(transferAmountError(2500, 100, 2500)).toBeNull()
  })

  it('abaixo do mínimo ou ilegível', () => {
    expect(transferAmountError(99, 100, 2500)).toBe('O mínimo é R$ 1.')
    expect(transferAmountError(null, 100, 2500)).toBe('O mínimo é R$ 1.')
  })

  it('acima do saldo', () => {
    expect(transferAmountError(2501, 100, 2500)).toBe('Saldo insuficiente.')
  })

  it('o mínimo vem do servidor (R$ 1 se não vier)', () => {
    expect(transferMin(view)).toBe(100)
    expect(transferMin({ ...view, transfer_min_cents: undefined })).toBe(100)
    expect(transferMin({ ...view, transfer_min_cents: 300 })).toBe(300)
  })
})

describe('canTransfer', () => {
  it('conta real com saldo de pelo menos o mínimo', () => {
    expect(canTransfer(view)).toBe(true)
    expect(canTransfer({ ...view, balance_cents: 99 })).toBe(false)
    expect(canTransfer({ ...view, balance_cents: -400 })).toBe(false)
    expect(canTransfer({ ...view, blocked: 'guest' })).toBe(false)
  })

  it('vale mesmo com a recarga desligada', () => {
    expect(canTransfer({ ...view, enabled: false, can_top_up: false })).toBe(true)
  })
})

describe('presente: valor do formulário', () => {
  it('só o mínimo (o teto depende de como paga)', () => {
    expect(giftAmountError(100, 100)).toBeNull()
    expect(giftAmountError(500000, 100)).toBeNull()
    expect(giftAmountError(99, 100)).toBe('O mínimo é R$ 1.')
    expect(giftAmountError(null, 100)).toBe('O mínimo é R$ 1.')
  })
})

describe('presente: como pagar', () => {
  it('com saldo e recarga ligada, as duas formas valem', () => {
    expect(payOptions(view, 1000)).toEqual({
      own: { enabled: true, reason: null },
      buy: { enabled: true, reason: null }
    })
  })

  it('meus créditos: desabilitado sem saldo, com o texto de saldo insuficiente', () => {
    expect(payOptions(view, 2501).own).toEqual({ enabled: false, reason: 'Saldo insuficiente.' })
    expect(payOptions({ ...view, balance_cents: -400 }, 100).own.enabled).toBe(false)
    expect(payOptions(view, 2500).own.enabled).toBe(true)
  })

  it('meus créditos: conta bloqueada não envia', () => {
    const own = payOptions({ ...view, blocked: 'email', can_top_up: false }, 1000).own
    expect(own).toEqual({ enabled: false, reason: 'Confirme seu e-mail para adicionar créditos.' })
  })

  it('comprar: fora de R$ 5 a R$ 1.000, desabilitado com o texto dos limites', () => {
    const limits = 'Escolha um valor entre R$ 5 e R$ 1.000.'
    expect(payOptions(view, 499).buy).toEqual({ enabled: false, reason: limits })
    expect(payOptions(view, 100001).buy).toEqual({ enabled: false, reason: limits })
    expect(payOptions(view, 500).buy.enabled).toBe(true)
    expect(payOptions(view, 100000).buy.enabled).toBe(true)
  })

  it('comprar: recarga desligada ou conta bloqueada', () => {
    expect(payOptions({ ...view, enabled: false, can_top_up: false }, 1000).buy).toEqual({
      enabled: false,
      reason: 'A recarga está desligada no momento.'
    })
    expect(payOptions({ ...view, can_top_up: false, blocked: 'guest' }, 1000).buy).toEqual({
      enabled: false,
      reason: 'Contas de convidado não podem adicionar créditos.'
    })
  })

  it('o botão "Enviar presente" vale com saldo ou com a recarga ligada', () => {
    expect(canSendGift(view)).toBe(true)
    expect(canSendGift({ ...view, balance_cents: 0 })).toBe(true)
    expect(canSendGift({ ...view, enabled: false, can_top_up: false })).toBe(true)
    expect(canSendGift({ ...view, balance_cents: 0, enabled: false, can_top_up: false })).toBe(
      false
    )
  })
})

describe('textos da spec', () => {
  it('confirmação, sucesso, saldo e presente', () => {
    expect(confirmText(1000, 'Bia')).toBe('Enviar R$ 10,00 para Bia? Não dá para desfazer.')
    expect(balanceText(2500)).toBe('Seu saldo: R$ 25,00')
    expect(giftSentText('Bia')).toBe('Presente enviado para Bia.')
    expect(PAY_TITLE).toBe('Como você quer enviar?')
    expect(buyLabel('Bia')).toBe('Comprar créditos para Bia')
  })

  it('nome do amigo: o de exibição, senão o usuário', () => {
    expect(friendName({ username: 'bia', display_name: 'Bia' })).toBe('Bia')
    expect(friendName({ username: 'bia', display_name: '' })).toBe('bia')
  })

  it('erros do servidor', () => {
    expect(transferErrorMessage('not_friend')).toBe(
      'Vocês precisam ser amigos para enviar créditos.'
    )
    expect(transferErrorMessage('insufficient')).toBe('Saldo insuficiente.')
    expect(transferErrorMessage('recipient_not_eligible')).toBe(
      'Essa conta ainda não pode receber créditos.'
    )
    expect(transferErrorMessage(undefined)).toBe(
      'Não deu para enviar agora. Tente de novo em instantes.'
    )
  })

  it('presente recusado na recarga usa os mesmos textos', () => {
    expect(errorMessage('not_friend')).toBe('Vocês precisam ser amigos para enviar créditos.')
    expect(errorMessage('recipient_not_eligible')).toBe(
      'Essa conta ainda não pode receber créditos.'
    )
  })
})

describe('newTransferKey', () => {
  it('uma chave nova a cada envio, no formato que o servidor aceita', () => {
    const a = newTransferKey()
    expect(a).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
    expect(newTransferKey()).not.toBe(a)
  })

  it('keyForReview: a mesma chave para o mesmo amigo e valor; outra se mudar', () => {
    const first = keyForReview({ key: '', keyFor: null }, 'u2', 1000)
    expect(first.key).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
    expect(first.keyFor).toEqual({ friendId: 'u2', amountCents: 1000 })
    expect(keyForReview(first, 'u2', 1000).key).toBe(first.key)
    expect(keyForReview(first, 'u2', 2000).key).not.toBe(first.key)
    expect(keyForReview(first, 'u3', 1000).key).not.toBe(first.key)
  })
})

describe('extrato com a outra pessoa', () => {
  it('as duas formas de presente leem como presente', () => {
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
