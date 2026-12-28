import {
  authorizeDeepLink,
  authorizeHref,
  authorizePath,
  parseAuthorizeDeepLink,
  parseAuthorizeSearch,
  requestFromHref,
  safeAuthorizePath
} from './authorizeRequest'

const REQUEST = {
  response_type: 'code',
  client_id: 'https://claude.ai/oauth/client.json',
  redirect_uri: 'http://localhost:3118/callback?a=1&b=2',
  scope: 'perfil.ler mensagens.ler',
  state: 'x+y/z=&#',
  code_challenge: 'abc',
  code_challenge_method: 'S256',
  resource: 'https://app-salinha.bhrx.com.br/mcp'
}

describe('parseAuthorizeSearch', () => {
  it('lê os 8 parâmetros como vieram; o que falta vira texto vazio', () => {
    expect(parseAuthorizeSearch('?client_id=abc&state=s')).toEqual({
      response_type: '',
      client_id: 'abc',
      redirect_uri: '',
      scope: '',
      state: 's',
      code_challenge: '',
      code_challenge_method: '',
      resource: ''
    })
  })

  it('sem o programa não há pedido', () => {
    expect(parseAuthorizeSearch('')).toBeNull()
    expect(parseAuthorizeSearch('?client_id=&state=s')).toBeNull()
  })

  it('ida e volta pela rota não muda nada', () => {
    const path = authorizePath(REQUEST)
    expect(path.startsWith('/autorizar?')).toBe(true)
    expect(parseAuthorizeSearch(path.slice('/autorizar'.length))).toEqual(REQUEST)
  })
})

describe('safeAuthorizePath', () => {
  it('aceita só a rota interna e joga fora parâmetro desconhecido', () => {
    expect(safeAuthorizePath('/autorizar?client_id=abc&next=https://evil.com&token=1')).toBe(
      '/autorizar?client_id=abc'
    )
  })

  it.each([
    '//evil.com/autorizar?client_id=abc',
    'https://evil.com/autorizar?client_id=abc',
    '/\\evil.com?client_id=abc',
    '/autorizar/../..//evil.com?client_id=abc',
    'javascript:alert(1)//autorizar?client_id=abc',
    '/autorizar@evil.com?client_id=abc',
    '/autorizar',
    '/autorizar?state=sem-programa',
    '/servers/1?client_id=abc',
    '',
    null
  ])('recusa %j', (raw) => {
    expect(safeAuthorizePath(raw)).toBeNull()
  })

  it('recusa pedido grande demais', () => {
    expect(safeAuthorizePath(`/autorizar?client_id=${'a'.repeat(9000)}`)).toBeNull()
  })
})

describe('salinha://autorizar', () => {
  it('ida e volta pelo link do aplicativo', () => {
    const link = authorizeDeepLink(REQUEST)
    expect(link.startsWith('salinha://autorizar?')).toBe(true)
    expect(parseAuthorizeDeepLink(link)).toBe(authorizePath(REQUEST))
  })

  it('tolera a barra que o Windows acrescenta e a caixa do esquema', () => {
    expect(parseAuthorizeDeepLink('SALINHA://autorizar/?client_id=abc')).toBe(
      '/autorizar?client_id=abc'
    )
  })

  it.each([
    'salinha://autorizar',
    'salinha://autorizar/outra?client_id=abc',
    'salinha://autorizar.evil?client_id=abc',
    'salinha://convite/K7P2QX9M',
    'salinha://servers?client_id=abc',
    'https://autorizar?client_id=abc',
    'salinha://autorizar?state=x',
    `salinha://autorizar?client_id=${'a'.repeat(9000)}`
  ])('ignora %s', (url) => {
    expect(parseAuthorizeDeepLink(url)).toBeNull()
  })
})

describe('a rota da tela no app', () => {
  it('o pedido vai e volta igual, mesmo decodificado duas vezes no caminho', () => {
    const request = { ...parseAuthorizeSearch('?client_id=x')!, state: 'a%2Bb+c=/&~ç "d"', redirect_uri: 'https://claude.ai/cb?x=1%252' }
    const packed = new URL(`https://x${authorizeHref(authorizePath(request))}`).searchParams.get('pedido')!
    expect(packed).not.toContain('%')
    expect(requestFromHref(decodeURIComponent(packed))).toEqual(request)
  })

  it('parâmetro ausente ou estragado: sem pedido', () => {
    expect(requestFromHref(undefined)).toBeNull()
    expect(requestFromHref('~3Fstate~3Dx')).toBeNull()
    expect(requestFromHref('~E0~A4')).toBeNull()
  })
})
