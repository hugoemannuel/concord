import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/creditos', async (orig) => ({
  ...(await orig<typeof import('../api/creditos')>()),
  fetchCredits: vi.fn(),
  createTransfer: vi.fn()
}))

import { ApiError } from '../../../shared/api/client'
import { createTransfer, fetchCredits, type CreditsEntry } from '../api/creditos'
import { useCreditosStore } from './creditosStore'
import { usePresenteStore } from './presenteStore'

const st = (): ReturnType<typeof usePresenteStore.getState> => usePresenteStore.getState()
const bia = { id: 'u2', name: 'Bia' }

const entry: CreditsEntry = {
  id: 9,
  kind: 'transferencia_enviada',
  amount_cents: -1000,
  method: '',
  description: '',
  created_at: '2026-12-03T15:00:00Z',
  peer: { id: 'u2', username: 'bia', display_name: 'Bia' },
  message: 'valeu'
}

beforeEach(() => {
  usePresenteStore.setState({ key: '', keyFor: null, busy: false })
  st().hide()
  vi.mocked(createTransfer).mockReset().mockResolvedValue({ entry, balance_cents: 1500 })
  vi.mocked(fetchCredits).mockReset().mockRejectedValue(new Error('sem rede'))
})

const toConfirm = (): void => {
  st().show()
  st().pickFriend(bia)
  st().review(1000, 'valeu')
}

/** O creditosStore com buyGift e hide falsos (a compra em si é testada lá). */
function fakeCreditos(): { buyGift: ReturnType<typeof vi.fn>; hide: ReturnType<typeof vi.fn> } {
  const fakes = { buyGift: vi.fn(), hide: vi.fn() }
  useCreditosStore.setState(fakes)
  return fakes
}

const realCreditos = useCreditosStore.getState()
afterEach(() =>
  useCreditosStore.setState({ buyGift: realCreditos.buyGift, hide: realCreditos.hide })
)

describe('presenteStore: o fluxo único', () => {
  it('amigo, valor e mensagem → como pagar', () => {
    st().show()
    st().choose(1000, 'valeu')
    expect(st()).toMatchObject({ step: 'form', error: 'Escolha um amigo.' })
    st().pickFriend(bia)
    st().choose(1000, 'valeu')
    expect(st()).toMatchObject({ step: 'pay', amountCents: 1000, message: 'valeu', error: null })
  })

  it('"Usar meus pontos" pede a confirmação', () => {
    st().show()
    st().pickFriend(bia)
    st().choose(1000, 'valeu')
    st().review(st().amountCents, st().message)
    expect(st().step).toBe('confirm')
  })

  it('"Comprar pontos para…" segue para o pagamento da recarga de presente', () => {
    const { buyGift } = fakeCreditos()
    st().show()
    st().pickFriend(bia)
    st().choose(1000, 'valeu')
    st().buy()
    expect(st().step).toBe('buy')
    expect(buyGift).toHaveBeenCalledWith(bia, 1000, 'valeu')
  })

  it('voltar: da compra e da forma de pagar', () => {
    const { hide } = fakeCreditos()
    st().show()
    st().pickFriend(bia)
    st().choose(1000, 'valeu')
    st().buy()
    st().back()
    expect(st().step).toBe('pay')
    expect(hide).toHaveBeenCalled()
    st().back()
    expect(st()).toMatchObject({ step: 'form', amountCents: 1000, message: 'valeu' })
  })

  it('fechar no meio da compra esquece a recarga de presente', () => {
    const { hide } = fakeCreditos()
    st().show()
    st().hide()
    expect(hide).toHaveBeenCalled()
  })
})

describe('presenteStore', () => {
  it('abre no formulário, limpo', () => {
    st().show()
    expect(st()).toMatchObject({ open: true, step: 'form', friend: null, error: null })
  })

  it('revisar exige um amigo', () => {
    st().show()
    st().review(1000, '')
    expect(st().step).toBe('form')
    expect(st().error).toBe('Escolha um amigo.')
  })

  it('revisar guarda valor e mensagem, gera a chave e pede confirmação', () => {
    toConfirm()
    expect(st()).toMatchObject({
      step: 'confirm',
      amountCents: 1000,
      message: 'valeu',
      error: null
    })
    expect(st().key).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
  })

  it('enviar manda a chave e termina no sucesso', async () => {
    toConfirm()
    const key = st().key
    await st().send()
    expect(createTransfer).toHaveBeenCalledWith({
      to_user_id: 'u2',
      amount_cents: 1000,
      message: 'valeu',
      key
    })
    expect(st()).toMatchObject({ step: 'done', busy: false, error: null })
    expect(fetchCredits).toHaveBeenCalled()
  })

  it('erro do servidor fica na confirmação e a nova tentativa usa a mesma chave', async () => {
    toConfirm()
    const key = st().key
    vi.mocked(createTransfer).mockRejectedValueOnce(
      new ApiError(409, 'saldo insuficiente', 'insufficient', {})
    )
    await st().send()
    expect(st()).toMatchObject({ step: 'confirm', busy: false, error: 'Saldo insuficiente.' })
    await st().send()
    expect(vi.mocked(createTransfer).mock.calls.map((c) => c[0].key)).toEqual([key, key])
    expect(st().step).toBe('done')
  })

  it('saldo insuficiente: o saldo é recarregado (ele mudou)', async () => {
    toConfirm()
    vi.mocked(createTransfer).mockRejectedValueOnce(
      new ApiError(409, 'saldo insuficiente', 'insufficient', {})
    )
    vi.mocked(fetchCredits).mockClear()
    await st().send()
    expect(st()).toMatchObject({ step: 'confirm', busy: false, error: 'Saldo insuficiente.' })
    expect(fetchCredits).toHaveBeenCalled()
  })

  it('sem rede: o texto genérico', async () => {
    toConfirm()
    vi.mocked(createTransfer).mockRejectedValueOnce(new Error('offline'))
    await st().send()
    expect(st().error).toBe('Não deu para enviar agora. Tente de novo em instantes.')
  })

  it('voltar mantém os valores; revisar de novo gera outra chave', () => {
    toConfirm()
    const key = st().key
    st().back()
    expect(st()).toMatchObject({ step: 'pay', amountCents: 1000, message: 'valeu', friend: bia })
    st().review(2000, '')
    expect(st().key).not.toBe(key)
  })

  it('não envia duas vezes ao mesmo tempo', async () => {
    toConfirm()
    const first = st().send()
    void st().send()
    await first
    expect(createTransfer).toHaveBeenCalledTimes(1)
  })

  it('fechar limpa a tela (a chave fica até o sucesso)', () => {
    toConfirm()
    st().hide()
    expect(st()).toMatchObject({ open: false, step: 'form', friend: null, amountCents: 0 })
  })

  it('a chave só muda com outro amigo, outro valor ou depois do sucesso', async () => {
    toConfirm()
    const key = st().key
    st().back()
    st().review(1000, 'outra mensagem')
    expect(st().key).toBe(key)
    // Falhou (talvez tenha chegado ao servidor), fechou e tentou de novo: mesma chave.
    vi.mocked(createTransfer).mockRejectedValueOnce(new Error('offline'))
    await st().send()
    st().hide()
    toConfirm()
    expect(st().key).toBe(key)
    st().back()
    st().pickFriend({ id: 'u3', name: 'Caio' })
    st().review(1000, '')
    const caio = st().key
    expect(caio).not.toBe(key)
    await st().send()
    expect(st().step).toBe('done')
    st().hide()
    st().show()
    st().pickFriend({ id: 'u3', name: 'Caio' })
    st().review(1000, '')
    expect(st().key).not.toBe(caio)
  })

  it('voltar não faz nada enquanto envia', async () => {
    toConfirm()
    let finish: () => void = () => {}
    vi.mocked(createTransfer).mockReturnValueOnce(
      new Promise((ok) => (finish = () => ok({ entry, balance_cents: 1500 })))
    )
    const sending = st().send()
    st().back()
    expect(st()).toMatchObject({ step: 'confirm', busy: true })
    finish()
    await sending
    expect(st().step).toBe('done')
  })

  it('resposta atrasada de outra chave não vale para a janela reaberta', async () => {
    toConfirm()
    let finish: () => void = () => {}
    vi.mocked(createTransfer).mockReturnValueOnce(
      new Promise((ok) => (finish = () => ok({ entry, balance_cents: 1500 })))
    )
    const sending = st().send()
    st().hide()
    st().show()
    st().pickFriend({ id: 'u3', name: 'Caio' })
    st().review(500, '')
    finish()
    await sending
    expect(st()).toMatchObject({ step: 'confirm', busy: false, error: null })
    expect(st().friend?.id).toBe('u3')
  })

  it('erro atrasado de outra chave também é ignorado', async () => {
    toConfirm()
    let fail: () => void = () => {}
    vi.mocked(createTransfer).mockReturnValueOnce(
      new Promise((_, no) => (fail = () => no(new Error('offline'))))
    )
    const sending = st().send()
    st().hide()
    st().show()
    st().pickFriend({ id: 'u3', name: 'Caio' })
    st().review(500, '')
    fail()
    await sending
    expect(st().error).toBeNull()
  })
})
