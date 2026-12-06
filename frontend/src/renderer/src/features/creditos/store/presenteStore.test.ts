import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCreditosStore } from './creditosStore'
import { usePresenteStore } from './presenteStore'

const st = (): ReturnType<typeof usePresenteStore.getState> => usePresenteStore.getState()
const bia = { id: 'u2', name: 'Bia' }

/** O creditosStore com buyGift e hide falsos (a compra em si é testada lá). */
function fakeCreditos(): { buyGift: ReturnType<typeof vi.fn>; hide: ReturnType<typeof vi.fn> } {
  const fakes = { buyGift: vi.fn(), hide: vi.fn() }
  useCreditosStore.setState(fakes)
  return fakes
}

const realCreditos = useCreditosStore.getState()
beforeEach(() => st().hide())
afterEach(() =>
  useCreditosStore.setState({ buyGift: realCreditos.buyGift, hide: realCreditos.hide })
)

describe('presenteStore: comprar pontos para um amigo', () => {
  it('abre no formulário, limpo', () => {
    st().show()
    expect(st()).toMatchObject({ open: true, step: 'form', friend: null, error: null })
  })

  it('continuar exige um amigo', () => {
    const { buyGift } = fakeCreditos()
    st().show()
    st().choose(1000, 'valeu')
    expect(st()).toMatchObject({ step: 'form', error: 'Escolha um amigo.' })
    expect(buyGift).not.toHaveBeenCalled()
  })

  it('amigo, pontos e mensagem → direto para o pagamento da compra de presente', () => {
    const { buyGift } = fakeCreditos()
    st().show()
    st().pickFriend(bia)
    st().choose(1000, 'valeu')
    expect(st()).toMatchObject({ step: 'buy', amountCents: 1000, message: 'valeu', error: null })
    expect(buyGift).toHaveBeenCalledWith(bia, 1000, 'valeu')
  })

  it('voltar da compra: o formulário com os mesmos valores, e a compra esquecida', () => {
    const { hide } = fakeCreditos()
    st().show()
    st().pickFriend(bia)
    st().choose(1000, 'valeu')
    st().back()
    expect(st()).toMatchObject({ step: 'form', amountCents: 1000, message: 'valeu', friend: bia })
    expect(hide).toHaveBeenCalled()
  })

  it('fechar limpa a tela e esquece a compra de presente', () => {
    const { hide } = fakeCreditos()
    st().show()
    st().pickFriend(bia)
    st().choose(1000, 'valeu')
    st().hide()
    expect(hide).toHaveBeenCalled()
    expect(st()).toMatchObject({ open: false, step: 'form', friend: null, amountCents: 0 })
  })
})
