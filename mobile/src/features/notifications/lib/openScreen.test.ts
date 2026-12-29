import type { NotificationRoute } from './notificationRoute'
import { openOnce, type ScreenStack } from './openScreen'

const DM: NotificationRoute = { pathname: '/dm/[conversationId]', params: { conversationId: 'c1', name: 'Ana', type: 'dm' } }
const dm = (id: string) => ({ name: 'dm/[conversationId]', params: { conversationId: id } })
const profile = { name: 'perfil/[id]', params: { id: 'u1' } }

function open(route: NotificationRoute, screens: ScreenStack['routes']) {
  const deps = { push: jest.fn(), replace: jest.fn(), pop: jest.fn() }
  const stack: ScreenStack = { key: 'raiz', index: 0, routes: [{ name: '(app)', state: { key: 'app', routes: [{ name: 'index' }, ...screens] } }] }
  openOnce(route, { ...deps, stack: () => stack })
  return deps
}

describe('openOnce', () => {
  it('a conversa já está na frente: fica onde está', () => {
    const deps = open(DM, [dm('c1')])
    expect(deps.push).not.toHaveBeenCalled()
    expect(deps.pop).not.toHaveBeenCalled()
  })

  it('está aberta por baixo do perfil: volta para ela em vez de empilhar outra', () => {
    const deps = open(DM, [dm('c1'), profile, profile])
    expect(deps.pop).toHaveBeenCalledWith(2, 'app')
    expect(deps.push).not.toHaveBeenCalled()
  })

  it('outra conversa na frente: abre a do aviso', () => {
    const deps = open(DM, [dm('c2')])
    expect(deps.push).toHaveBeenCalledWith(DM)
  })

  it('Amigos já aberto: troca para a aba do aviso', () => {
    const route = { pathname: '/amigos', params: { aba: 'pendentes' } }
    const deps = open(route, [{ name: 'amigos' }])
    expect(deps.replace).toHaveBeenCalledWith(route)
    expect(deps.push).not.toHaveBeenCalled()
  })

  it('navegação ainda sem telas (o toque abriu o app): abre', () => {
    const push = jest.fn()
    openOnce(DM, { stack: () => undefined, push, replace: jest.fn(), pop: jest.fn() })
    expect(push).toHaveBeenCalledWith(DM)
  })
})
