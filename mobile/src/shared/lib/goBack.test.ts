import { goBack } from './goBack'

const routerWith = (hasPrevious: boolean) => ({ canGoBack: () => hasPrevious, back: jest.fn(), replace: jest.fn() })

describe('goBack', () => {
  it('com uma tela atrás, volta para ela', () => {
    const router = routerWith(true)
    goBack(router)
    expect(router.back).toHaveBeenCalledTimes(1)
    expect(router.replace).not.toHaveBeenCalled()
  })

  // Regressão: aberta por link ou notificação, a seta de voltar não fazia nada.
  it('sem tela atrás, vai para o início (ou para onde a rota pedir)', () => {
    const router = routerWith(false)
    goBack(router)
    goBack(router, '/configuracoes/bots')
    expect(router.back).not.toHaveBeenCalled()
    expect(router.replace.mock.calls).toEqual([['/'], ['/configuracoes/bots']])
  })
})
