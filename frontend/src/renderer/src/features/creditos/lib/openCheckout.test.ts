import { afterEach, describe, expect, it, vi } from 'vitest'
import { prepareCheckout } from './openCheckout'

interface FakeTab {
  closed: boolean
  opener: unknown
  location: { href: string }
  close: () => void
}

const fakeTab = (): FakeTab => {
  const tab: FakeTab = {
    closed: false,
    opener: {},
    location: { href: 'about:blank' },
    close: () => {}
  }
  tab.close = vi.fn(() => {
    tab.closed = true
  })
  return tab
}

const stubOpen = (result: unknown): ReturnType<typeof vi.fn> => {
  const open = vi.fn(() => result)
  vi.stubGlobal('window', { open })
  return open
}

afterEach(() => vi.unstubAllGlobals())

describe('prepareCheckout', () => {
  it('na web abre a aba em branco na hora (no clique) e navega depois', () => {
    const tab = fakeTab()
    const open = stubOpen(tab)
    const go = prepareCheckout(true)
    expect(open).toHaveBeenCalledTimes(1)
    expect(open).toHaveBeenCalledWith('', '_blank')
    expect(tab.opener).toBeNull()

    go('https://checkout.stripe.com/c/pay/cs_1')
    expect(tab.location.href).toBe('https://checkout.stripe.com/c/pay/cs_1')
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('na web com o pop-up bloqueado, tenta abrir a URL direto', () => {
    const open = stubOpen(null)
    const go = prepareCheckout(true)
    go('https://checkout.stripe.com/x')
    expect(open).toHaveBeenLastCalledWith('https://checkout.stripe.com/x', '_blank')
  })

  it('na web, se a aba foi fechada antes da URL chegar, abre outra', () => {
    const tab = fakeTab()
    const open = stubOpen(tab)
    const go = prepareCheckout(true)
    tab.closed = true
    go('https://checkout.stripe.com/y')
    expect(open).toHaveBeenLastCalledWith('https://checkout.stripe.com/y', '_blank')
  })

  it('cancelar fecha a aba em branco (a recarga falhou)', () => {
    const tab = fakeTab()
    stubOpen(tab)
    prepareCheckout(true).cancel()
    expect(tab.close).toHaveBeenCalled()
  })

  it('fora da web não abre nada antes; a URL vai para o window.open', () => {
    const open = stubOpen(null)
    const go = prepareCheckout(false)
    expect(open).not.toHaveBeenCalled()
    go('https://checkout.stripe.com/z')
    expect(open).toHaveBeenCalledWith('https://checkout.stripe.com/z', '_blank')
    go.cancel()
  })
})
