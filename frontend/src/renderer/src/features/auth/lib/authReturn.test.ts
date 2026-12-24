import { describe, expect, it } from 'vitest'
import { authPathFromSearch, authPathWithReturn, returnPathFromSearch } from './authReturn'

const PATH = '/autorizar?client_id=https%3A%2F%2Fclaude.ai%2Fc.json&state=a%2Bb%26c'

describe('volta para o pedido depois de entrar', () => {
  it('leva o pedido inteiro pelo login e traz de volta igual', () => {
    const login = authPathWithReturn('/login', PATH)
    expect(login.startsWith('/login?voltar=')).toBe(true)
    expect(returnPathFromSearch(login.slice('/login'.length))).toBe(PATH)
  })

  it.each([
    '//evil.com',
    'https://evil.com/autorizar?client_id=a',
    '/\\evil.com',
    'javascript:alert(1)',
    '/servers/1',
    '/autorizar'
  ])('nunca volta para %s', (raw) => {
    expect(returnPathFromSearch(`?voltar=${encodeURIComponent(raw)}`)).toBeNull()
  })

  it('sem destino, nada', () => {
    expect(returnPathFromSearch('')).toBeNull()
  })
})

describe('authPathFromSearch', () => {
  it('do login para o cadastro leva o pedido ou o convite', () => {
    const search = authPathWithReturn('/login', PATH).slice('/login'.length)
    expect(authPathFromSearch('/register', search)).toBe(authPathWithReturn('/register', PATH))
    expect(authPathFromSearch('/register', '?convite=K7P2')).toBe('/register?convite=K7P2')
    expect(authPathFromSearch('/login', '?voltar=//evil.com')).toBe('/login')
  })
})
