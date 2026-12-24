import { describe, expect, it } from 'vitest'
import { programReturnUrl } from './programReturnUrl'

describe('programReturnUrl', () => {
  it.each([
    'https://claude.ai/api/mcp/auth_callback?code=abc&state=x',
    'http://localhost:3118/callback?code=abc',
    'http://127.0.0.1:33418/?code=abc',
    'http://[::1]:8080/cb?code=abc',
    'cursor://anysphere.cursor-mcp/oauth/callback?code=abc',
    'vscode://vscode.github-authentication/did-authenticate?code=abc',
    'vscode-insiders://x/y?code=abc',
    'windsurf://x/y?code=abc',
    'zed://x/y?code=abc',
    'claude://x/y?code=abc',
    'com.exemplo.app:/oauth?code=abc'
  ])('deixa voltar para %s', (url) => {
    expect(programReturnUrl(url)).toBe(url)
  })

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,oi',
    'file:///etc/passwd',
    'ms-settings:privacy',
    'search-ms:query=x',
    'smb://servidor/pasta',
    'salinha://convite/K7P2',
    'http://exemplo.com/cb',
    'http://localhost.exemplo.com/cb',
    'http://usuario:senha@localhost/cb',
    'https://claude.ai@exemplo.com/cb',
    'https://',
    '//exemplo.com',
    '/autorizar?x=1',
    'https://exemplo.com\\@claude.ai/',
    'https://exemplo.com/a b',
    ' https://exemplo.com',
    'https://exemplo.com/\n',
    ''
  ])('recusa %j', (url) => {
    expect(programReturnUrl(url)).toBeNull()
  })

  it('recusa o que não é texto e o que é grande demais', () => {
    expect(programReturnUrl(undefined)).toBeNull()
    expect(programReturnUrl({ href: 'https://claude.ai' })).toBeNull()
    expect(programReturnUrl(`https://claude.ai/?x=${'a'.repeat(20_000)}`)).toBeNull()
  })
})
