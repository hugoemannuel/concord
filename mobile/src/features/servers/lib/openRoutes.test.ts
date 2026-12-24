import { hasServerRoute } from './openRoutes'

describe('hasServerRoute', () => {
  it('acha a tela do servidor em qualquer nível da pilha', () => {
    const state = { routes: [{ params: {}, state: { routes: [{}, { params: { serverId: 's1' } }, { params: { id: 'perfil' } }] } }] }
    expect(hasServerRoute(state, 's1')).toBe(true)
    expect(hasServerRoute(state, 's2')).toBe(false)
    expect(hasServerRoute(undefined, 's1')).toBe(false)
  })
})
