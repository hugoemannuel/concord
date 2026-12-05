import { describe, expect, it } from 'vitest'
import type { Coin, CreditsEntry, CreditsView, TopUp } from '../api/creditos'
import {
  amountError,
  blockedMessage,
  coinLabel,
  creditedPartially,
  entryDate,
  entryLabel,
  errorMessage,
  EXPIRED_MESSAGE,
  formatBRL,
  parseAmount,
  PARTIAL_MESSAGE,
  partialNotice,
  payLabels,
  sectionVisible,
  signedBRL
} from './creditos'

describe('parseAmount', () => {
  it.each([
    ['10', 1000],
    ['10,5', 1050],
    ['10,50', 1050],
    ['10.50', 1050],
    ['12.5', 1250],
    ['R$ 10', 1000],
    ['r$10,00', 1000],
    ['1.000,00', 100000],
    ['1.000', 100000],
    [' 25 ', 2500],
    ['0,99', 99]
  ])('"%s" vira %i centavos', (raw, cents) => {
    expect(parseAmount(raw)).toBe(cents)
  })

  it.each([
    '',
    '   ',
    'abc',
    '-5',
    '0',
    '0,00',
    '10,555',
    '10.5.5',
    'R$',
    '1,2,3',
    '10 reais',
    'NaN',
    'Infinity'
  ])('"%s" não é valor', (raw) => {
    expect(parseAmount(raw)).toBeNull()
  })
})

describe('amountError', () => {
  const text = 'Escolha um valor entre R$ 5 e R$ 1.000.'
  it('fora dos limites ou ilegível mostra o texto da spec', () => {
    expect(amountError(null, 500, 100000)).toBe(text)
    expect(amountError(499, 500, 100000)).toBe(text)
    expect(amountError(100001, 500, 100000)).toBe(text)
  })
  it('dentro dos limites não tem erro', () => {
    expect(amountError(500, 500, 100000)).toBeNull()
    expect(amountError(100000, 500, 100000)).toBeNull()
  })
})

describe('formatBRL', () => {
  it('formata em reais com espaço comum', () => {
    expect(formatBRL(1000)).toBe('R$ 10,00')
    expect(formatBRL(-400)).toBe('-R$ 4,00')
    expect(formatBRL(5)).toBe('R$ 0,05')
    expect(formatBRL(100000)).toBe('R$ 1.000,00')
  })
})

describe('entryLabel', () => {
  const entry = (over: Partial<CreditsEntry>): CreditsEntry => ({
    id: 1,
    kind: 'recarga',
    amount_cents: 1000,
    method: '',
    description: '',
    created_at: '2026-12-03T12:00:00Z',
    ...over
  })
  it('nomeia cada tipo com os textos da spec', () => {
    expect(entryLabel(entry({ method: 'pix' }))).toBe('Recarga por Pix')
    expect(entryLabel(entry({ method: 'card' }))).toBe('Recarga por cartão')
    expect(entryLabel(entry({ method: 'crypto' }))).toBe('Recarga por cripto')
    expect(entryLabel(entry({ method: 'crypto', partial: true }))).toBe(
      'Recarga por cripto (parcial)'
    )
    expect(entryLabel(entry({ method: '' }))).toBe('Recarga')
    expect(entryLabel(entry({ kind: 'estorno' }))).toBe('Estorno')
    expect(entryLabel(entry({ kind: 'estorno_desfeito' }))).toBe('Estorno desfeito')
    expect(entryLabel(entry({ kind: 'disputa' }))).toBe('Pagamento contestado')
    expect(entryLabel(entry({ kind: 'disputa_ganha' }))).toBe('Contestação resolvida a seu favor')
  })
  it('gasto e ajuste usam a descrição', () => {
    expect(entryLabel(entry({ kind: 'gasto', description: 'Palpite' }))).toBe('Palpite')
    expect(entryLabel(entry({ kind: 'ajuste', description: 'Correção' }))).toBe('Correção')
    expect(entryLabel(entry({ kind: 'ajuste', description: '' }))).toBe('Ajuste')
  })
})

describe('blockedMessage', () => {
  it('explica por que a conta não recarrega', () => {
    expect(blockedMessage('email')).toBe('Confirme seu e-mail para adicionar créditos.')
    expect(blockedMessage('guest')).toBe('Contas de convidado não podem adicionar créditos.')
    expect(blockedMessage('bot')).toBe('Bots não podem adicionar créditos.')
    expect(blockedMessage('')).toBe('')
  })
})

describe('errorMessage', () => {
  it('traduz o código do servidor', () => {
    expect(errorMessage('invalid_amount')).toBe('Escolha um valor entre R$ 5 e R$ 1.000.')
    expect(errorMessage('too_many_pending')).toBe(
      'Você já tem 3 pagamentos pendentes. Veja em Pagamentos pendentes: continue ou cancele um deles.'
    )
  })
  it('sem código conhecido, um texto genérico', () => {
    expect(errorMessage(undefined)).toBe(errorMessage('qualquer'))
    expect(errorMessage(undefined)).not.toBe('')
  })
})

describe('textos fixos', () => {
  it('expirou e parcial', () => {
    expect(EXPIRED_MESSAGE).toBe('O prazo desse pagamento acabou. É só gerar outro.')
    expect(PARTIAL_MESSAGE).toBe(
      'Recebemos menos do que o combinado. Fale com a gente para resolver.'
    )
  })
})

describe('partialNotice', () => {
  const t: TopUp = {
    id: 'c1',
    provider: 'nowpayments',
    amount_cents: 2500,
    status: 'failed',
    reason: 'partial',
    method: 'crypto',
    url: '',
    expires_at: '2026-12-05T12:30:00Z',
    created_at: '2026-12-05T12:00:00Z'
  }
  it('creditada pela metade: quanto entrou de quanto', () => {
    expect(partialNotice({ ...t, status: 'paid', credited_cents: 1750 })).toBe(
      'Chegou menos do que o combinado: entraram R$ 17,50 de R$ 25,00.'
    )
  })
  it('nada entrou (ou servidor antigo): o texto de antes', () => {
    expect(partialNotice(t)).toBe(PARTIAL_MESSAGE)
    expect(partialNotice({ ...t, credited_cents: 0 })).toBe(PARTIAL_MESSAGE)
  })
  it('paga por inteiro não é parcial', () => {
    expect(creditedPartially({ ...t, status: 'paid', credited_cents: 2500 })).toBe(false)
    expect(creditedPartially({ ...t, status: 'paid', reason: '', credited_cents: 1750 })).toBe(
      false
    )
    expect(creditedPartially({ ...t, status: 'paid', credited_cents: 1750 })).toBe(true)
  })
})

describe('sectionVisible', () => {
  const view: CreditsView = {
    enabled: false,
    providers: { stripe: false, crypto: false },
    can_top_up: false,
    blocked: '',
    balance_cents: 0,
    min_cents: 500,
    max_cents: 100000,
    presets: [1000, 2500, 5000, 10000],
    entries: [],
    pending: []
  }
  it('aparece ligada, com saldo ou com extrato', () => {
    expect(sectionVisible({ ...view, enabled: true })).toBe(true)
    expect(sectionVisible({ ...view, balance_cents: -400 })).toBe(true)
    expect(
      sectionVisible({
        ...view,
        entries: [
          {
            id: 1,
            kind: 'recarga',
            amount_cents: 1000,
            method: 'pix',
            description: '',
            created_at: ''
          }
        ]
      })
    ).toBe(true)
  })
  it('desligada, sem saldo nem extrato (ou sem resposta), some', () => {
    expect(sectionVisible(view)).toBe(false)
    expect(sectionVisible(null)).toBe(false)
  })
  it('fora da prévia do time (o GET /creditos vem desligado, zerado e sem listas), some', () => {
    const hidden: CreditsView = {
      ...view,
      presets: [],
      min_cents: 0,
      max_cents: 0,
      transfer_min_cents: 0
    }
    expect(sectionVisible(hidden)).toBe(false)
  })
})

describe('signedBRL', () => {
  it('positivo ganha o "+"', () => {
    expect(signedBRL(2500)).toBe('+R$ 25,00')
    expect(signedBRL(-400)).toBe('-R$ 4,00')
  })
})

describe('entryDate', () => {
  it('data e hora de Brasília', () => {
    expect(entryDate('2026-12-03T15:05:00Z')).toBe('03/12/2026 12:05')
  })
})

describe('payLabels', () => {
  const coins: Coin[] = [{ code: 'usdtbsc', label: 'USDT', network: 'BSC', min_cents: 300 }]
  const pay = { amount: '4.1', currency: 'usdtbsc', address: 'x', network: 'bsc', memo: '' }
  it('usa o nome e a rede da lista de moedas', () => {
    expect(payLabels(pay, coins)).toEqual({ coin: 'USDT', network: 'BSC' })
  })
  it('sem a moeda na lista, cai no que o provedor mandou', () => {
    expect(payLabels({ ...pay, currency: 'xmr', network: 'xmr' }, null)).toEqual({
      coin: 'XMR',
      network: 'XMR'
    })
  })
})

describe('coinLabel', () => {
  const coin = (label: string, network: string): Coin => ({
    code: 'x',
    label,
    network,
    min_cents: 500
  })
  it('mostra a rede quando ela não é a própria moeda', () => {
    expect(coinLabel(coin('USDT', 'BSC'))).toBe('USDT (rede BSC)')
    expect(coinLabel(coin('USDC', 'Solana'))).toBe('USDC (rede Solana)')
    expect(coinLabel(coin('Bitcoin', 'Bitcoin'))).toBe('Bitcoin')
    expect(coinLabel(coin('Monero', ''))).toBe('Monero')
  })
})
