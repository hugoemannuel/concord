import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/creditos', async (orig) => ({
  ...(await orig<typeof import('../api/creditos')>()),
  fetchCredits: vi.fn(),
  fetchEntries: vi.fn(),
  fetchCoins: vi.fn(),
  createTopUp: vi.fn(),
  fetchTopUp: vi.fn()
}))

const checkout = vi.hoisted(() => ({ go: vi.fn(), cancel: vi.fn() }))
vi.mock('../lib/openCheckout', () => ({
  prepareCheckout: vi.fn(() => Object.assign(checkout.go, { cancel: checkout.cancel }))
}))

import { ApiError } from '../../../shared/api/client'
import {
  createTopUp,
  fetchCoins,
  fetchCredits,
  fetchEntries,
  fetchTopUp,
  type CreditsEntry,
  type CreditsView,
  type TopUp
} from '../api/creditos'
import { prepareCheckout } from '../lib/openCheckout'
import { useCreditosStore } from './creditosStore'

const entry: CreditsEntry = {
  id: 7,
  kind: 'recarga',
  amount_cents: 1000,
  method: 'pix',
  description: '',
  created_at: '2026-12-03T12:00:00Z'
}

const view: CreditsView = {
  enabled: true,
  providers: { stripe: true, crypto: false },
  can_top_up: true,
  blocked: '',
  balance_cents: 0,
  min_cents: 500,
  max_cents: 100000,
  presets: [1000, 2500, 5000, 10000],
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
  created_at: '2026-12-03T12:00:00Z'
}

const st = (): ReturnType<typeof useCreditosStore.getState> => useCreditosStore.getState()

beforeEach(() => {
  st().reset()
  vi.mocked(fetchCredits).mockReset().mockResolvedValue(view)
  vi.mocked(fetchEntries).mockReset().mockResolvedValue([])
  vi.mocked(fetchCoins).mockReset().mockResolvedValue([])
  vi.mocked(createTopUp).mockReset().mockResolvedValue(topUp)
  vi.mocked(fetchTopUp).mockReset()
  vi.mocked(prepareCheckout).mockClear()
  checkout.go.mockReset()
  checkout.cancel.mockReset()
})

const startStripe = async (): Promise<void> => {
  await st().load()
  st().show()
  st().chooseAmount(2500)
  await vi.waitFor(() => expect(st().step).toBe('waiting'))
}

describe('creditosStore', () => {
  it('load guarda a visão', async () => {
    await st().load()
    expect(st().view).toEqual(view)
  })

  it('load sem rede mantém o que tinha', async () => {
    await st().load()
    vi.mocked(fetchCredits).mockRejectedValue(new Error('offline'))
    await st().load()
    expect(st().view).toEqual(view)
  })

  it('show com um provedor pula a escolha do método', async () => {
    await st().load()
    st().show()
    expect(st().open).toBe(true)
    expect(st().step).toBe('amount')
    expect(st().method).toBe('stripe')
  })

  it('show só com cripto começa no valor, com cripto', async () => {
    vi.mocked(fetchCredits).mockResolvedValue({
      ...view,
      providers: { stripe: false, crypto: true }
    })
    await st().load()
    st().show()
    expect(st().step).toBe('amount')
    expect(st().method).toBe('nowpayments')
  })

  it('show com dois provedores começa no método', async () => {
    vi.mocked(fetchCredits).mockResolvedValue({
      ...view,
      providers: { stripe: true, crypto: true }
    })
    await st().load()
    st().show()
    expect(st().step).toBe('method')
    st().chooseMethod('nowpayments')
    expect(st().step).toBe('amount')
    expect(st().method).toBe('nowpayments')
  })

  it('Stripe: prepara a aba antes de chamar a API e vai para a espera', async () => {
    await startStripe()
    expect(createTopUp).toHaveBeenCalledWith({ amount_cents: 2500, provider: 'stripe' })
    const prepared = vi.mocked(prepareCheckout).mock.invocationCallOrder[0]
    const created = vi.mocked(createTopUp).mock.invocationCallOrder[0]
    expect(prepared).toBeLessThan(created)
    expect(checkout.go).toHaveBeenCalledWith(topUp.url)
    expect(st().topUp).toEqual(topUp)
    expect(st().amountCents).toBe(2500)
  })

  it('erro too_many_pending mostra a mensagem e fecha a aba em branco', async () => {
    vi.mocked(createTopUp).mockRejectedValue(new ApiError(429, 'x', 'too_many_pending'))
    await st().load()
    st().show()
    await st().start()
    expect(st().step).toBe('amount')
    expect(st().busy).toBe(false)
    expect(st().error).toBe(
      'Você já tem 3 recargas esperando pagamento. Pague uma ou espere elas vencerem.'
    )
    expect(checkout.cancel).toHaveBeenCalled()
    expect(checkout.go).not.toHaveBeenCalled()
  })

  it('erro not_eligible usa o motivo que o servidor mandou', async () => {
    vi.mocked(createTopUp).mockRejectedValue(
      new ApiError(403, 'x', 'not_eligible', { blocked: 'guest' })
    )
    await st().load()
    st().show()
    await st().start()
    expect(st().error).toBe('Contas de convidado não podem adicionar créditos.')
  })

  it('cripto: o valor leva às moedas e a recarga exige a moeda', async () => {
    const coins = [{ code: 'usdtbsc', label: 'USDT', network: 'BSC', min_cents: 300 }]
    vi.mocked(fetchCoins).mockResolvedValue(coins)
    vi.mocked(fetchCredits).mockResolvedValue({
      ...view,
      providers: { stripe: false, crypto: true }
    })
    await st().load()
    st().show()
    st().chooseAmount(2500)
    expect(st().step).toBe('coin')
    await vi.waitFor(() => expect(st().coins).toEqual(coins))

    await st().start()
    expect(createTopUp).not.toHaveBeenCalled()

    vi.mocked(createTopUp).mockResolvedValue({ ...topUp, provider: 'nowpayments' })
    await st().start('usdtbsc')
    expect(createTopUp).toHaveBeenCalledWith({
      amount_cents: 2500,
      provider: 'nowpayments',
      coin: 'usdtbsc'
    })
    expect(prepareCheckout).not.toHaveBeenCalled()
    expect(st().step).toBe('waiting')
  })

  it('creditos:recarga de outra recarga é ignorado', async () => {
    await startStripe()
    st().handleWsEvent({ type: 'creditos:recarga', payload: { id: 'outra', status: 'paid' } })
    expect(st().step).toBe('waiting')
  })

  it('creditos:recarga paga muda o passo e recarrega', async () => {
    await startStripe()
    vi.mocked(fetchCredits).mockClear()
    st().handleWsEvent({ type: 'creditos:recarga', payload: { id: 'r1', status: 'paid' } })
    expect(st().step).toBe('paid')
    expect(st().topUp?.status).toBe('paid')
    expect(fetchCredits).toHaveBeenCalled()
  })

  it('consulta que volta expirada volta ao começo com a mensagem', async () => {
    await startStripe()
    vi.mocked(fetchTopUp).mockResolvedValue({ ...topUp, status: 'expired' })
    await st().poll()
    expect(st().step).toBe('amount')
    expect(st().topUp).toBeNull()
    expect(st().error).toBe('O prazo desse pagamento acabou. É só gerar outro.')
  })

  const startCrypto = async (): Promise<void> => {
    vi.mocked(fetchCredits).mockResolvedValue({
      ...view,
      providers: { stripe: false, crypto: true }
    })
    vi.mocked(createTopUp).mockResolvedValue({ ...topUp, provider: 'nowpayments' })
    await st().load()
    st().show()
    st().chooseAmount(2500)
    await st().start('btc')
  }
  const PARTIAL = 'Recebemos menos do que o combinado. Fale com a gente para resolver.'
  const EXPIRED = 'O prazo desse pagamento acabou. É só gerar outro.'

  it('cripto que falhou por pagamento parcial mostra o texto do parcial', async () => {
    await startCrypto()
    st().handleWsEvent({
      type: 'creditos:recarga',
      payload: { id: 'r1', status: 'failed', reason: 'partial' }
    })
    expect(st().error).toBe(PARTIAL)
  })

  it('cripto que falhou sem motivo mostra o texto de prazo/falha', async () => {
    await startCrypto()
    st().handleWsEvent({
      type: 'creditos:recarga',
      payload: { id: 'r1', status: 'failed', reason: '' }
    })
    expect(st().error).toBe(EXPIRED)
  })

  it('consulta que volta com falha parcial mostra o texto do parcial', async () => {
    await startCrypto()
    vi.mocked(fetchTopUp).mockResolvedValue({
      ...topUp,
      provider: 'nowpayments',
      status: 'failed',
      reason: 'partial'
    })
    await st().poll()
    expect(st().error).toBe(PARTIAL)
  })

  it('poll pago vai para o passo recebido', async () => {
    await startStripe()
    vi.mocked(fetchTopUp).mockResolvedValue({ ...topUp, status: 'paid' })
    await st().poll()
    expect(fetchTopUp).toHaveBeenCalledWith('r1')
    expect(st().step).toBe('paid')
  })

  it('creditos:saldo atualiza o saldo e recarrega a primeira página do extrato', async () => {
    await st().load()
    vi.mocked(fetchEntries).mockResolvedValue([entry])
    st().handleWsEvent({ type: 'creditos:saldo', payload: { balance_cents: 1000 } })
    expect(st().view?.balance_cents).toBe(1000)
    expect(fetchEntries).toHaveBeenCalledWith(0)
    await vi.waitFor(() => expect(st().view?.entries).toEqual([entry]))
  })

  it('loadMore pede a página antes do último lançamento e anexa', async () => {
    const page = Array.from({ length: 20 }, (_, i) => ({ ...entry, id: 40 - i }))
    vi.mocked(fetchCredits).mockResolvedValue({ ...view, entries: page })
    await st().load()
    expect(st().entriesDone).toBe(false)
    vi.mocked(fetchEntries).mockResolvedValue([{ ...entry, id: 3 }])
    await st().loadMore()
    expect(fetchEntries).toHaveBeenCalledWith(21)
    expect(st().view?.entries).toHaveLength(21)
    expect(st().entriesDone).toBe(true)
  })

  it('reopen abre de novo a página da recarga', async () => {
    await startStripe()
    const open = vi.fn()
    vi.stubGlobal('window', { open })
    st().reopen()
    expect(open).toHaveBeenCalledWith(topUp.url, '_blank')
    vi.unstubAllGlobals()
  })

  it('hide zera o fluxo', async () => {
    await startStripe()
    st().hide()
    expect(st().open).toBe(false)
    expect(st().step).toBe('method')
    expect(st().topUp).toBeNull()
    expect(st().error).toBeNull()
    expect(st().view).toEqual(view)
  })
})
