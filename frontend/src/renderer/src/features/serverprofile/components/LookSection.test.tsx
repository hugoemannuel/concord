import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ draft: null as unknown }))

vi.mock('../../../shared/lib/config', () => ({ IS_WEB: true, API_BASE_URL: '/api' }))
vi.mock('../hooks/useProfileDraft', () => ({ useProfileDraft: () => state.draft }))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: (select: (s: unknown) => unknown) => select({ currentServer: { id: 's1', name: 'Salinha' } })
}))

import { renderToStaticMarkup } from 'react-dom/server'
import type { ServerTheme } from '../api/serverProfile'
import LookSection from './LookSection'

const IMAGE = '/api/server-profile-images/01234567-89ab-cdef-0123-456789abcdef'

function render(theme: ServerTheme): string {
  const draft = { banner: { preset: 'azul', image: '' }, theme }
  state.draft = { draft, dirty: false, saving: false, change: vi.fn(), reset: vi.fn(), save: vi.fn() }
  return renderToStaticMarkup(<LookSection />)
}

/** As classes de cada opção que se escolhe, sem as que só mudam a cor. */
function shapes(html: string): string[] {
  const COLOR = /^(hover:)?(bg|text)-(fg|brand|strong|secondary)|^border-(brand|subtle)$/
  return [...html.matchAll(/<button[^>]*aria-pressed[^>]*>/g)].map(([tag]) =>
    (/class="([^"]*)"/.exec(tag)?.[1] ?? '')
      .split(' ')
      .filter((c) => !COLOR.test(c))
      .join(' ')
  )
}

beforeEach(() => {
  state.draft = null
})

describe('LookSection: opções iguais (#940)', () => {
  it.each([
    ['sem imagem', { starter: '', image: '', dim: 50 }],
    ['com imagem', { starter: 'grafite', image: IMAGE, dim: 50 }]
  ])('%s: todas com o mesmo espaço, raio e borda, escolhida ou não', (_, theme) => {
    const all = shapes(render(theme))
    expect(all.length).toBeGreaterThanOrEqual(9)
    expect(new Set(all).size).toBe(1)
  })

  it('a escolhida não engrossa a borda', () => {
    expect(render({ starter: 'grafite', image: IMAGE, dim: 50 })).not.toMatch(/ring-[12] ring-brand/)
  })

  it('a imagem é uma escolha como as outras: sem imagem ou a enviada', () => {
    expect(render({ starter: '', image: '', dim: 50 })).toMatch(/aria-pressed="true"[^>]*>.*?Sem imagem/)
    const html = render({ starter: '', image: IMAGE, dim: 50 })
    expect(html).toContain('Trocar imagem')
    expect(html).not.toContain('Enviar imagem')
  })
})
