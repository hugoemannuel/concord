import { usePendingLinkStore } from '../store/pendingLinkStore'
import { routeSystemPath } from './systemPath'

const pending = () => usePendingLinkStore.getState().path

describe('routeSystemPath', () => {
  beforeEach(() => usePendingLinkStore.getState().clear())

  it('link que qualquer um pode abrir vai direto', () => {
    expect(routeSystemPath('https://app-salinha.bhrx.com.br/verify-email?token=a1', { initial: true })).toBe('/confirmar-email?token=a1')
    expect(pending()).toBeNull()
  })

  it('link que precisa da conta espera: a frio abre o início, com o app aberto fica onde está', () => {
    expect(routeSystemPath('salinha://convite/K7P2QX9M', { initial: true })).toBe('/')
    expect(pending()).toBe('/convite/K7P2QX9M')
    expect(routeSystemPath('salinha://autorizar?client_id=abc', { initial: false })).toBeNull()
    expect(pending()).toBe('/autorizar?pedido=~3Fclient_id~3Dabc')
  })

  it('no app publicado, outra tela por link não abre', () => {
    expect(routeSystemPath('salinha://configuracoes/account', { initial: false, dev: false })).toBeNull()
    expect(routeSystemPath('salinha:///', { initial: true, dev: false })).toBe('/')
    expect(routeSystemPath('salinha://configuracoes/account', { initial: false, dev: true })).toBe('salinha://configuracoes/account')
    expect(pending()).toBeNull()
  })

  it('caminho interno e endereço do Expo passam como vieram', () => {
    expect(routeSystemPath('/canal/c1?name=geral', { initial: true, dev: false })).toBe('/canal/c1?name=geral')
    expect(routeSystemPath('exp+salinha://expo-development-client/?url=x', { initial: true, dev: false })).toBe('exp+salinha://expo-development-client/?url=x')
  })
})
