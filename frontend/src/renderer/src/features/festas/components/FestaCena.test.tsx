import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('../store/festaSom', () => ({ createFestaSom: vi.fn() }))

import FestaCena from './FestaCena'

/** Um navegador de mentira: tamanho da janela e o que o sistema pede. */
function screen({ still = false, touch = false, width = 1280, height = 800 } = {}): void {
  const matches: Record<string, boolean> = {
    '(prefers-reduced-motion: reduce)': still,
    '(pointer: coarse)': touch
  }
  vi.stubGlobal('window', {
    innerWidth: width,
    innerHeight: height,
    matchMedia: (q: string) => ({ matches: matches[q] ?? false })
  })
}

const render = (kind: 'natal' | 'ano_novo', countdown = 0): string =>
  renderToStaticMarkup(
    <FestaCena
      kind={kind}
      countdown={countdown}
      year="2027"
      name="Bia"
      takeFocus
      onClose={() => {}}
    />
  )

beforeEach(() => screen())
afterEach(() => vi.unstubAllGlobals())

describe('a festa em tela cheia', () => {
  it('abre só com a cena e o fechar: o letreiro vem depois', () => {
    const html = render('natal')
    expect(html).toContain('aria-label="Feliz Natal"')
    expect(html).toContain('aria-label="Fechar"')
    expect(html).toContain('festa-treno')
    expect(html).not.toContain('festa-letreiro')
    expect(html).not.toContain('festa-conta')
  })

  it('reduzir movimento: a cena pronta, com letreiro, mensagem e botão, sem trenó nem dica de fogos', () => {
    screen({ still: true })
    const html = render('natal')
    expect(html).toContain('alt="Feliz Natal"')
    expect(html).toContain('Bia, que o seu Natal seja cheio de gente querida e boas conversas.')
    expect(html).toContain('Feliz Natal!</button>')
    expect(html).not.toContain('festa-treno')
    expect(html).not.toContain('soltar fogos')
  })

  it('a virada começa pelo número da contagem; no dia 1º, direto na cena', () => {
    expect(render('ano_novo', 9.4)).toMatch(/festa-conta[^>]*>10</)
    expect(render('ano_novo')).not.toContain('festa-conta')
    screen({ still: true })
    expect(render('ano_novo')).toContain(
      'Bia, obrigado por passar 2026 com a gente. Que venha 2027!'
    )
  })

  it('em janela em pé usa as ilustrações em pé', () => {
    screen({ width: 390, height: 844 })
    expect(render('natal')).toContain('vila-acesa-pe')
    expect(render('ano_novo')).toContain('praia-pe')
    screen()
    expect(render('natal')).not.toContain('-pe.')
  })
})
