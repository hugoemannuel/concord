
jest.mock('../api/creditos', () => ({
  ...jest.requireActual('../api/creditos'),
  fetchCredits: jest.fn(),
  fetchEntries: jest.fn(),
  fetchCoins: jest.fn(),
  createTopUp: jest.fn(),
  fetchTopUp: jest.fn()
}))

const LIMIT =
  'Você já tem 3 pagamentos pendentes. Veja em Pagamentos pendentes: continue ou cancele um deles.'

jest.mock('../lib/openCheckout', () => ({ openCheckout: jest.fn() }))

import { ApiError } from '../../../shared/api/client'
import {
  createTopUp,
  fetchCoins,
  fetchCredits,
  fetchTopUp,
  type CreditsView,
  type TopUp
} from '../api/creditos'
import { waitFor } from '@testing-library/react-native'
import { openCheckout } from '../lib/openCheckout'
import { useCreditosStore } from './creditosStore'
import { useRecargaStore } from './recargaStore'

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

const st = (): ReturnType<typeof useRecargaStore.getState> => useRecargaStore.getState()
const loadCredits = (): Promise<void> => useCreditosStore.getState().load()

beforeEach(() => {
  st().reset()
  useCreditosStore.getState().reset()
  jest.mocked(fetchCredits).mockReset().mockResolvedValue(view)
  jest.mocked(fetchCoins).mockReset().mockResolvedValue([])
  jest.mocked(createTopUp).mockReset().mockResolvedValue(topUp)
  jest.mocked(fetchTopUp).mockReset()
  jest.mocked(openCheckout).mockReset()
})

const startStripe = async (): Promise<void> => {
  await loadCredits()
  st().show()
  st().chooseMethod('card')
  st().chooseAmount(2500)
  await waitFor(() => expect(st().step).toBe('waiting'))
}

describe('recargaStore', () => {
  it('show só com o Stripe começa na escolha entre Pix e Cartão', async () => {
    await loadCredits()
    st().show()
    expect(st().open).toBe(true)
    expect(st().step).toBe('method')
    st().chooseMethod('pix')
    expect(st().step).toBe('amount')
    expect(st().method).toBe('pix')
  })

  it('show só com cripto começa no valor, com cripto', async () => {
    jest.mocked(fetchCredits).mockResolvedValue({
      ...view,
      providers: { stripe: false, crypto: true }
    })
    await loadCredits()
    st().show()
    expect(st().step).toBe('amount')
    expect(st().method).toBe('crypto')
  })

  it('show com dois provedores começa no método', async () => {
    jest.mocked(fetchCredits).mockResolvedValue({
      ...view,
      providers: { stripe: true, crypto: true }
    })
    await loadCredits()
    st().show()
    expect(st().step).toBe('method')
    st().chooseMethod('crypto')
    expect(st().step).toBe('amount')
    expect(st().method).toBe('crypto')
  })

  it('Pix: cria o pagamento no app, sem abrir aba, e vai para a espera com o QR', async () => {
    const pix = {
      ...topUp,
      provider: 'stripe_pix' as const,
      method: 'pix',
      pix: { code: '000201pix', qr: 'data:image/png;base64,iVBORw0KGgo=' }
    }
    jest.mocked(createTopUp).mockResolvedValue(pix)
    await loadCredits()
    st().show()
    st().chooseMethod('pix')
    st().chooseAmount(2500)
    await waitFor(() => expect(st().step).toBe('waiting'))
    expect(createTopUp).toHaveBeenCalledWith({ amount_cents: 2500, method: 'pix' })
    expect(openCheckout).not.toHaveBeenCalled()
    expect(st().topUp).toEqual(pix)
  })

  it('Cartão: cria o pagamento, abre a página e vai para a espera', async () => {
    await startStripe()
    expect(createTopUp).toHaveBeenCalledWith({ amount_cents: 2500, method: 'card' })
    expect(openCheckout).toHaveBeenCalledWith(topUp.url)
    expect(st().topUp).toEqual(topUp)
    expect(st().amountCents).toBe(2500)
  })

  it('erro too_many_pending mostra a mensagem e não abre página', async () => {
    jest.mocked(createTopUp).mockRejectedValue(new ApiError(429, 'x', 'too_many_pending'))
    await loadCredits()
    st().show()
    st().chooseMethod('card')
    await st().start()
    expect(st().step).toBe('amount')
    expect(st().busy).toBe(false)
    expect(st().error).toBe(LIMIT)
    expect(openCheckout).not.toHaveBeenCalled()
  })

  it('erro not_eligible usa o motivo que o servidor mandou', async () => {
    jest.mocked(createTopUp).mockRejectedValue(
      new ApiError(403, 'x', 'not_eligible', { blocked: 'guest' })
    )
    await loadCredits()
    st().show()
    await st().start()
    expect(st().error).toBe('Contas de convidado não podem comprar pontos.')
  })

  it('cripto: o valor leva às moedas e a recarga exige a moeda', async () => {
    const coins = [{ code: 'usdtbsc', label: 'USDT', network: 'BSC', min_cents: 300 }]
    jest.mocked(fetchCoins).mockResolvedValue(coins)
    jest.mocked(fetchCredits).mockResolvedValue({
      ...view,
      providers: { stripe: false, crypto: true }
    })
    await loadCredits()
    st().show()
    st().chooseAmount(2500)
    expect(st().step).toBe('coin')
    await waitFor(() => expect(st().coins).toEqual(coins))

    await st().start()
    expect(createTopUp).not.toHaveBeenCalled()

    jest.mocked(createTopUp).mockResolvedValue({ ...topUp, provider: 'nowpayments' })
    await st().start('usdtbsc')
    expect(createTopUp).toHaveBeenCalledWith({
      amount_cents: 2500,
      method: 'crypto',
      coin: 'usdtbsc'
    })
    expect(openCheckout).not.toHaveBeenCalled()
    expect(st().step).toBe('waiting')
  })

  it('creditos:recarga de outra recarga é ignorado', async () => {
    await startStripe()
    st().handleWsEvent({ type: 'creditos:recarga', payload: { id: 'outra', status: 'paid' } })
    expect(st().step).toBe('waiting')
  })

  it('creditos:recarga paga muda o passo e recarrega', async () => {
    await startStripe()
    jest.mocked(fetchCredits).mockClear()
    st().handleWsEvent({ type: 'creditos:recarga', payload: { id: 'r1', status: 'paid' } })
    expect(st().step).toBe('paid')
    expect(st().topUp?.status).toBe('paid')
    expect(fetchCredits).toHaveBeenCalled()
  })

  it('consulta que volta expirada volta ao começo com a mensagem', async () => {
    await startStripe()
    jest.mocked(fetchTopUp).mockResolvedValue({ ...topUp, status: 'expired' })
    await st().poll()
    expect(st().step).toBe('method')
    expect(st().topUp).toBeNull()
    expect(st().error).toBe('O prazo desse pagamento acabou. É só gerar outro.')
  })

  const startCrypto = async (): Promise<void> => {
    jest.mocked(fetchCredits).mockResolvedValue({
      ...view,
      providers: { stripe: false, crypto: true }
    })
    jest.mocked(createTopUp).mockResolvedValue({ ...topUp, provider: 'nowpayments' })
    await loadCredits()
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

  it('cripto creditada pela metade vai ao recebido sabendo quanto entrou', async () => {
    await startCrypto()
    st().handleWsEvent({
      type: 'creditos:recarga',
      payload: { id: 'r1', status: 'paid', reason: 'partial', credited_cents: 1750 }
    })
    expect(st().step).toBe('paid')
    expect(st().topUp).toMatchObject({ status: 'paid', reason: 'partial', credited_cents: 1750 })
    expect(st().error).toBeNull()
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
    jest.mocked(fetchTopUp).mockResolvedValue({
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
    jest.mocked(fetchTopUp).mockResolvedValue({ ...topUp, status: 'paid' })
    await st().poll()
    expect(fetchTopUp).toHaveBeenCalledWith('r1')
    expect(st().step).toBe('paid')
  })

  it('reopen abre de novo a página da recarga', async () => {
    await startStripe()
    st().reopen()
    expect(openCheckout).toHaveBeenLastCalledWith(topUp.url)
  })

  it('hide zera o fluxo', async () => {
    await startStripe()
    st().hide()
    expect(st().open).toBe(false)
    expect(st().step).toBe('method')
    expect(st().topUp).toBeNull()
    expect(st().error).toBeNull()
    expect(useCreditosStore.getState().view).toEqual(view)
  })

  const pixPending: TopUp = {
    ...topUp,
    id: 'p1',
    provider: 'stripe_pix',
    method: 'pix',
    url: 'https://payments.stripe.com/qr/instructions/x',
    pix: { code: '000201pix', qr: 'data:image/png;base64,iVBORw0KGgo=' }
  }

  it('Continuar no Pix reabre a espera com o mesmo QR, sem abrir aba', async () => {
    await loadCredits()
    st().resume(pixPending)
    expect(st()).toMatchObject({ open: true, step: 'waiting', topUp: pixPending, method: 'pix' })
    expect(st().topUp?.pix?.qr).toBe(pixPending.pix?.qr)
    expect(openCheckout).not.toHaveBeenCalled()
  })

  it('Continuar no cartão abre de novo a página do Stripe (no clique)', () => {
    const card = { ...topUp, id: 'c1', method: 'card' }
    st().resume(card)
    expect(st()).toMatchObject({ step: 'waiting', topUp: card, method: 'card' })
    expect(openCheckout).toHaveBeenLastCalledWith(card.url)
  })

  it('Continuar na cripto carrega as moedas (nome e rede)', async () => {
    const coins = [{ code: 'usdtbsc', label: 'USDT', network: 'BSC', min_cents: 300 }]
    jest.mocked(fetchCoins).mockResolvedValue(coins)
    st().resume({ ...topUp, provider: 'nowpayments', method: 'crypto' })
    expect(st().method).toBe('crypto')
    await waitFor(() => expect(st().coins).toEqual(coins))
  })

  it('Continuar num presente lembra para quem é e o valor (se vencer, gera outro igual)', async () => {
    await loadCredits()
    st().resume({ ...pixPending, gift_to: 'u2', gift_to_name: 'Ana' })
    expect(st().giftTo).toEqual({ id: 'u2', name: 'Ana' })
    st().handleWsEvent({ type: 'creditos:recarga', payload: { id: 'p1', status: 'expired' } })
    expect(st()).toMatchObject({ step: 'method', amountCents: 2500, giftTo: { id: 'u2' } })
  })

  it('a espera que acaba sem pagar tira a recarga da lista de pendentes', async () => {
    jest.mocked(fetchCredits).mockResolvedValue({ ...view, pending: [pixPending] })
    await loadCredits()
    st().resume(pixPending)
    jest.mocked(fetchCredits).mockClear()
    jest.mocked(fetchTopUp).mockResolvedValue({ ...pixPending, status: 'expired' })
    await st().poll()
    expect(fetchCredits).toHaveBeenCalled()
  })

  it('Voltar da espera mantém a recarga pendente e atualiza a lista', async () => {
    await startStripe()
    jest.mocked(fetchCredits).mockClear()
    st().back()
    expect(st()).toMatchObject({ open: true, step: 'method', topUp: null })
    expect(fetchCredits).toHaveBeenCalled()
  })

  it('fechar a janela na espera atualiza a lista de pendentes', async () => {
    await startStripe()
    jest.mocked(fetchCredits).mockClear()
    st().hide()
    expect(st().open).toBe(false)
    expect(fetchCredits).toHaveBeenCalled()
  })

  it('fechar a janela fora da espera não relê a lista', async () => {
    await loadCredits()
    st().show()
    jest.mocked(fetchCredits).mockClear()
    st().hide()
    expect(fetchCredits).not.toHaveBeenCalled()
  })

  it('Voltar da espera reaberta pela lista fecha a janela', async () => {
    await loadCredits()
    st().resume(pixPending)
    jest.mocked(fetchCredits).mockClear()
    st().back()
    expect(st().open).toBe(false)
    expect(fetchCredits).toHaveBeenCalled()
  })

  it('creditos:recarga de uma pendente da lista atualiza a lista', async () => {
    jest.mocked(fetchCredits).mockResolvedValue({ ...view, pending: [pixPending] })
    await loadCredits()
    jest.mocked(fetchCredits).mockClear()
    st().handleWsEvent({ type: 'creditos:recarga', payload: { id: 'p1', status: 'paid' } })
    expect(fetchCredits).toHaveBeenCalled()
  })

  it('recarga cancelada (em outro aparelho) volta ao começo sem aviso', async () => {
    await startStripe()
    st().handleWsEvent({
      type: 'creditos:recarga',
      payload: { id: 'r1', status: 'expired', reason: 'canceled' }
    })
    expect(st()).toMatchObject({ step: 'method', topUp: null, error: null })
  })
})
