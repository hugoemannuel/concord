import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/creditos', async (orig) => ({
  ...(await orig<typeof import('../api/creditos')>()),
  fetchCredits: vi.fn(),
  fetchEntries: vi.fn(),
  fetchCoins: vi.fn(),
  createTopUp: vi.fn()
}))

const checkout = vi.hoisted(() => ({ go: vi.fn(), cancel: vi.fn() }))
vi.mock('../lib/openCheckout', () => ({
  prepareCheckout: vi.fn(() => Object.assign(checkout.go, { cancel: checkout.cancel }))
}))

import {
  CREDITS_TOPUP,
  createTopUp,
  fetchCoins,
  fetchCredits,
  type CreditsView,
  type TopUp
} from '../api/creditos'
import { EXPIRED_MESSAGE } from '../lib/creditos'
import { prepareCheckout } from '../lib/openCheckout'
import { useCreditosStore } from './creditosStore'

const view: CreditsView = {
  enabled: true,
  providers: { stripe: true, crypto: true },
  can_top_up: true,
  blocked: '',
  balance_cents: 0,
  min_cents: 500,
  max_cents: 100000,
  presets: [1000, 2500, 5000, 10000],
  transfer_min_cents: 100,
  entries: [],
  pending: []
}

const topUp: TopUp = {
  id: 'r1',
  provider: 'stripe',
  amount_cents: 2500,
  status: 'pending',
  reason: '',
  method: '',
  url: 'https://checkout.stripe.com/c/pay/cs_1',
  expires_at: '2026-12-03T12:30:00Z',
  created_at: '2026-12-03T12:00:00Z',
  gift_to: 'u2'
}

const bia = { id: 'u2', name: 'Bia' }
const st = (): ReturnType<typeof useCreditosStore.getState> => useCreditosStore.getState()

const loadWith = async (v: CreditsView): Promise<void> => {
  vi.mocked(fetchCredits).mockResolvedValue(v)
  await st().load()
}

beforeEach(async () => {
  st().reset()
  vi.mocked(fetchCredits).mockReset()
  vi.mocked(createTopUp).mockReset().mockResolvedValue(topUp)
  vi.mocked(fetchCoins)
    .mockReset()
    .mockResolvedValue([{ code: 'usdtbsc', label: 'USDT', network: 'BSC', min_cents: 500 }])
  vi.mocked(prepareCheckout).mockClear()
  await loadWith(view)
})

describe('creditosStore: presente comprado', () => {
  it('"Adicionar créditos" é só para mim', () => {
    st().show()
    expect(st()).toMatchObject({ open: true, giftTo: null, giftMessage: '' })
  })

  it('com os dois provedores, comprar para o amigo vai à escolha do pagamento', () => {
    st().buyGift(bia, 2500, 'valeu')
    expect(st()).toMatchObject({
      open: false,
      step: 'method',
      amountCents: 2500,
      giftTo: bia,
      giftMessage: 'valeu'
    })
    expect(createTopUp).not.toHaveBeenCalled()
  })

  it('Cartão: já abre o pagamento com o amigo e a mensagem', async () => {
    st().buyGift(bia, 2500, 'valeu')
    st().chooseMethod('card')
    expect(prepareCheckout).toHaveBeenCalled()
    await vi.waitFor(() => expect(st().step).toBe('waiting'))
    expect(createTopUp).toHaveBeenCalledWith({
      amount_cents: 2500,
      method: 'card',
      gift_to: 'u2',
      message: 'valeu'
    })
  })

  it('Pix: cria o pagamento no app com o amigo, sem abrir aba', async () => {
    st().buyGift(bia, 2500, '')
    st().chooseMethod('pix')
    await vi.waitFor(() => expect(st().step).toBe('waiting'))
    expect(prepareCheckout).not.toHaveBeenCalled()
    expect(createTopUp).toHaveBeenCalledWith({ amount_cents: 2500, method: 'pix', gift_to: 'u2' })
  })

  it('cripto: escolhe a moeda e a recarga leva o amigo', async () => {
    st().buyGift(bia, 2500, '')
    st().chooseMethod('crypto')
    expect(st().step).toBe('coin')
    await st().start('usdtbsc')
    expect(createTopUp).toHaveBeenCalledWith({
      amount_cents: 2500,
      method: 'crypto',
      coin: 'usdtbsc',
      gift_to: 'u2'
    })
  })

  it('só com o Stripe, comprar vai à escolha entre Pix e Cartão', async () => {
    await loadWith({ ...view, providers: { stripe: true, crypto: false } })
    st().buyGift(bia, 1000, '')
    expect(st()).toMatchObject({ step: 'method', amountCents: 1000, giftTo: bia })
    expect(createTopUp).not.toHaveBeenCalled()
  })

  it('só com cripto, comprar vai direto à moeda', () => {
    return loadWith({ ...view, providers: { stripe: false, crypto: true } }).then(() => {
      st().buyGift(bia, 1000, '')
      expect(st()).toMatchObject({ step: 'coin', method: 'crypto', amountCents: 1000 })
    })
  })

  it('voltar da moeda mantém o valor e o amigo', () => {
    st().buyGift(bia, 2500, 'valeu')
    st().chooseMethod('crypto')
    st().back()
    expect(st()).toMatchObject({
      step: 'method',
      amountCents: 2500,
      giftTo: bia,
      giftMessage: 'valeu'
    })
  })

  it('pagamento que venceu volta à escolha do pagamento sem perder o presente', async () => {
    st().buyGift(bia, 2500, 'valeu')
    st().chooseMethod('card')
    await vi.waitFor(() => expect(st().step).toBe('waiting'))
    st().handleWsEvent({ type: CREDITS_TOPUP, payload: { id: 'r1', status: 'expired' } })
    expect(st()).toMatchObject({
      step: 'method',
      amountCents: 2500,
      giftTo: bia,
      error: EXPIRED_MESSAGE
    })
  })

  it('fechar esquece o amigo e a mensagem', () => {
    st().buyGift(bia, 2500, 'valeu')
    st().hide()
    expect(st()).toMatchObject({ giftTo: null, giftMessage: '', step: 'method' })
  })
})
