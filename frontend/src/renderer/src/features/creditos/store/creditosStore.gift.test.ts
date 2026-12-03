import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/creditos', async (orig) => ({
  ...(await orig<typeof import('../api/creditos')>()),
  fetchCredits: vi.fn(),
  fetchEntries: vi.fn(),
  createTopUp: vi.fn()
}))

const checkout = vi.hoisted(() => ({ go: vi.fn(), cancel: vi.fn() }))
vi.mock('../lib/openCheckout', () => ({
  prepareCheckout: vi.fn(() => Object.assign(checkout.go, { cancel: checkout.cancel }))
}))

import { createTopUp, fetchCredits, type CreditsView, type TopUp } from '../api/creditos'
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

beforeEach(async () => {
  st().reset()
  vi.mocked(fetchCredits).mockReset().mockResolvedValue(view)
  vi.mocked(createTopUp).mockReset().mockResolvedValue(topUp)
  vi.mocked(prepareCheckout).mockClear()
  await st().load()
})

describe('creditosStore: presente', () => {
  it('"Adicionar créditos" abre para mim; "Dar de presente" abre para um amigo', () => {
    st().show()
    expect(st()).toMatchObject({ open: true, gift: false, giftTo: null })
    st().hide()
    st().showGift()
    expect(st()).toMatchObject({ open: true, gift: true, giftTo: null, step: 'method' })
  })

  it('para um amigo sem amigo escolhido não abre o pagamento', () => {
    st().showGift()
    st().chooseMethod('stripe')
    st().chooseAmount(2500)
    expect(st().error).toBe('Escolha um amigo.')
    expect(prepareCheckout).not.toHaveBeenCalled()
    expect(createTopUp).not.toHaveBeenCalled()
  })

  it('com o amigo escolhido a recarga leva o gift_to', async () => {
    st().showGift()
    st().pickGift(bia)
    st().chooseMethod('stripe')
    st().chooseAmount(2500)
    await vi.waitFor(() => expect(st().step).toBe('waiting'))
    expect(createTopUp).toHaveBeenCalledWith({
      amount_cents: 2500,
      provider: 'stripe',
      gift_to: 'u2'
    })
  })

  it('"Para mim" esquece o amigo', () => {
    st().showGift()
    st().pickGift(bia)
    st().chooseGift(false)
    expect(st()).toMatchObject({ gift: false, giftTo: null })
    st().chooseGift(true)
    expect(st()).toMatchObject({ gift: true, giftTo: null })
  })

  it('voltar ao método mantém o presente e o amigo', () => {
    st().showGift()
    st().pickGift(bia)
    st().chooseMethod('nowpayments')
    st().back()
    expect(st()).toMatchObject({ step: 'method', gift: true, giftTo: bia })
  })
})
