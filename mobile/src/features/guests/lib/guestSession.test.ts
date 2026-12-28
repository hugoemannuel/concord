import { guestAsUser } from './guestSession'

describe('sessão do visitante sem conta', () => {
  it('vira um usuário mínimo do app', () => {
    const user = guestAsUser({ user: { id: 'g1', username: 'visitante-abc', display_name: 'Ana' } })
    expect(user).toEqual({ id: 'g1', username: 'visitante-abc', display_name: 'Ana', email: '' })
  })
})
