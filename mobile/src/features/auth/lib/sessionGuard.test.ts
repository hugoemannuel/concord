import { useAuthStore } from '../store/authStore'
import { sessionGuard } from './sessionGuard'

jest.mock('./secureTokens', () => ({ loadTokens: jest.fn(), saveTokens: jest.fn().mockResolvedValue(undefined), clearTokens: jest.fn().mockResolvedValue(undefined) }))

describe('sessionGuard', () => {
  beforeEach(() => useAuthStore.getState().signIn({ accessToken: 'a', refreshToken: 'r' }))

  it('renovar o token continua na mesma sessão', async () => {
    const same = sessionGuard()
    await useAuthStore.getState().setTokens({ accessToken: 'b', refreshToken: 's' })
    expect(same()).toBe(true)
  })

  it('sair e entrar de novo já é outra sessão', async () => {
    const same = sessionGuard()
    await useAuthStore.getState().signOut()
    await useAuthStore.getState().signIn({ accessToken: 'c', refreshToken: 't' })
    expect(same()).toBe(false)
  })
})
