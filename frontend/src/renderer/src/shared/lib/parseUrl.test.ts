import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseUrl } from './parseUrl'

afterEach(() => vi.unstubAllGlobals())

describe('parseUrl', () => {
  it('endereço completo vira URL; o resto é null', () => {
    expect(parseUrl('https://salinha.exemplo/bots/1')?.pathname).toBe('/bots/1')
    expect(parseUrl('/bots/1')).toBeNull()
    expect(parseUrl('')).toBeNull()
  })

  // Regressão: iPhone com iOS 16 e Chrome até o 119 (o Windows 7 para no 109) não têm URL.canParse;
  // cada clique no app lançava TypeError.
  it('funciona no navegador sem URL.canParse', () => {
    const Real = URL
    vi.stubGlobal('URL', class extends Real { static canParse = undefined as never })
    expect(parseUrl('https://salinha.exemplo/x')?.origin).toBe('https://salinha.exemplo')
    expect(parseUrl('nada')).toBeNull()
  })
})
