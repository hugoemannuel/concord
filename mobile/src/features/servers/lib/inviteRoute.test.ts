import { useSelectedServerStore } from '../store/selectedServerStore'
import { inviteRouteProps } from './inviteRoute'

const router = (canGoBack: boolean) => ({ canGoBack: () => canGoBack, back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() })

describe('inviteRouteProps', () => {
  it('normaliza o código; abrir seleciona o servidor e volta à lista', () => {
    const r = router(true)
    const props = inviteRouteProps('abcd-1234', r)
    expect(props.code).toBe('ABCD1234')
    props.onOpen('s1')
    expect(useSelectedServerStore.getState().serverId).toBe('s1')
    expect(r.dismissTo).toHaveBeenCalledWith('/')
  })

  it('fechar volta; aberto direto pelo link (sem tela antes), vai para a lista', () => {
    const withBack = router(true)
    inviteRouteProps('ABCD1234', withBack).onClose()
    expect(withBack.back).toHaveBeenCalled()
    const cold = router(false)
    inviteRouteProps(undefined, cold).onClose()
    expect(cold.replace).toHaveBeenCalledWith('/')
    expect(inviteRouteProps('??', cold).code).toBe('??')
  })
})
