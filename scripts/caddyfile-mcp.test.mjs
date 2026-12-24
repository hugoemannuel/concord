// O MCP e o OAuth (docs/adr/0130) são do backend, mas ficam fora do /api: sem
// estes caminhos no Caddy, a IA receberia o index.html do app.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (name) => readFileSync(new URL(`../deploy/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const active = (text) => text.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n')

// O casamento de caminho do Caddy: igual, ou prefixo quando termina em *.
const matches = (pattern, path) => (pattern.endsWith('*') ? path.startsWith(pattern.slice(0, -1)) : path === pattern)

for (const name of ['Caddyfile', 'Caddyfile.modelo']) {
  test(`deploy/${name}: o app no navegador leva o MCP e o OAuth ao backend`, () => {
    const matcher = active(read(name)).match(/@backend path ([^\n]+)/)
    assert.ok(matcher, 'sem @backend')
    const patterns = matcher[1].trim().split(/\s+/)
    const toBackend = (path) => patterns.some((p) => matches(p, path))
    for (const path of [
      '/mcp',
      '/api/mcp',
      '/oauth/authorize',
      '/oauth/token',
      '/oauth/register',
      '/oauth/revoke',
      '/.well-known/oauth-authorization-server',
      '/.well-known/oauth-protected-resource',
      '/.well-known/oauth-protected-resource/mcp'
    ]) {
      assert.ok(toBackend(path), `${path} não vai para o backend`)
    }
    // A página de consentimento é do app.
    for (const path of ['/autorizar', '/', '/login']) assert.ok(!toBackend(path), `${path} foi para o backend`)
  })
}
