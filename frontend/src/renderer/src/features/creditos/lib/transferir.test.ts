import { describe, expect, it } from 'vitest'
import type { CreditsView } from '../api/creditos'
import {
  buyLabel,
  canSendOwn,
  confirmText,
  keyForReview,
  OWN_LABEL,
  payOptions,
  sendableCents,
  sendableText,
  transferErrorMessage
} from './transferir'

const view: CreditsView = {
  enabled: true,
  providers: { stripe: true, crypto: false },
  can_top_up: true,
  blocked: '',
  balance_cents: 4000,
  min_cents: 500,
  max_cents: 100000,
  presets: [1000, 2500, 5000, 10000],
  entries: [],
  pending: []
}

describe('textos do envio do saldo', () => {
  it('a opção e o quanto dá para enviar: o saldo todo, em pontos inteiros', () => {
    expect(OWN_LABEL).toBe('Usar meus pontos')
    expect(sendableText(view)).toBe('Você pode enviar até 40 pontos.')
    expect(sendableText({ ...view, balance_cents: 100 })).toBe('Você pode enviar até 1 ponto.')
    // A fração (cripto que chegou a menos) não se envia: pontos inteiros.
    expect(sendableText({ ...view, balance_cents: 333 })).toBe('Você pode enviar até 3 pontos.')
    expect(sendableCents({ ...view, balance_cents: 333 })).toBe(300)
    // Saldo negativo (estorno depois de gastar): nada.
    expect(sendableText({ ...view, balance_cents: -500 })).toBe('Você pode enviar até 0 pontos.')
  })

  it('a compra para o amigo, a confirmação em pontos', () => {
    expect(buyLabel('Bia')).toBe('Comprar pontos para Bia')
    expect(confirmText(1000, 'Bia')).toBe('Enviar 10 pontos para Bia? Não dá para desfazer.')
    expect(confirmText(100, 'Bia')).toBe('Enviar 1 ponto para Bia? Não dá para desfazer.')
  })
})

describe('canSendOwn', () => {
  it('conta real com pelo menos 1 ponto no saldo', () => {
    expect(canSendOwn(view)).toBe(true)
    expect(canSendOwn({ ...view, balance_cents: 99 })).toBe(false)
    expect(canSendOwn({ ...view, balance_cents: 0 })).toBe(false)
    expect(canSendOwn({ ...view, balance_cents: -100 })).toBe(false)
    expect(canSendOwn({ ...view, blocked: 'guest' })).toBe(false)
  })
})

describe('payOptions', () => {
  it('dentro do saldo e dos limites da compra: as duas valem', () => {
    expect(payOptions(view, 1000)).toEqual({
      own: { enabled: true, reason: null },
      buy: { enabled: true, reason: null }
    })
  })

  it('o saldo todo vale, venha de onde vier', () => {
    expect(payOptions(view, 4000).own).toEqual({ enabled: true, reason: null })
  })

  it('acima do saldo: "Usar meus pontos" desabilitado, saldo insuficiente', () => {
    const { own, buy } = payOptions(view, 5000)
    expect(own).toEqual({ enabled: false, reason: 'Saldo insuficiente.' })
    expect(buy.enabled).toBe(true)
  })

  it('abaixo do mínimo da compra: só do saldo', () => {
    const { own, buy } = payOptions(view, 300)
    expect(own.enabled).toBe(true)
    expect(buy).toEqual({
      enabled: false,
      reason: 'Escolha um número inteiro de 5 a 1.000 pontos.'
    })
  })

  it('conta que não pode enviar nem comprar', () => {
    const { own, buy } = payOptions({ ...view, blocked: 'email', can_top_up: false }, 300)
    expect(own).toEqual({ enabled: false, reason: 'Sua conta não pode enviar pontos.' })
    expect(buy).toEqual({ enabled: false, reason: 'Confirme seu e-mail para comprar pontos.' })
  })

  it('compra desligada', () => {
    expect(payOptions({ ...view, enabled: false, can_top_up: false }, 1000).buy).toEqual({
      enabled: false,
      reason: 'A compra de pontos está desligada no momento.'
    })
  })
})

describe('keyForReview', () => {
  it('a mesma chave enquanto o amigo e o valor não mudam', () => {
    const first = keyForReview({ key: '', keyFor: null }, 'u2', 1000)
    expect(first.key).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
    expect(keyForReview(first, 'u2', 1000).key).toBe(first.key)
    expect(keyForReview(first, 'u3', 1000).key).not.toBe(first.key)
    expect(keyForReview(first, 'u2', 2000).key).not.toBe(first.key)
  })
})

describe('transferErrorMessage', () => {
  it('pelo código do servidor', () => {
    expect(transferErrorMessage('insufficient')).toBe('Saldo insuficiente.')
    expect(transferErrorMessage('not_friend')).toBe(
      'Vocês precisam ser amigos para enviar um presente.'
    )
    expect(transferErrorMessage('recipient_not_eligible')).toBe(
      'Essa conta ainda não pode receber pontos.'
    )
    expect(transferErrorMessage('not_eligible')).toBe('Sua conta não pode enviar pontos.')
  })

  it('sem código conhecido, o genérico', () => {
    expect(transferErrorMessage()).toBe('Não deu para enviar agora. Tente de novo em instantes.')
    expect(transferErrorMessage('key_reused')).toBe(
      'Não deu para enviar agora. Tente de novo em instantes.'
    )
  })
})
