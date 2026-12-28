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
    ['com imagem', { starter: 'grafite', image: IMAGE, dim: 50 }],
    ['com cor própria', { starter: '', image: '', dim: 50, custom: { colors: ['#102040'], text: '#ffffff' } }]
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

describe('LookSection: fundo feito à mão (#943)', () => {
  const custom = { colors: ['#102040', '#401020'], angle: 90, border: '#00ff00', text: '#ffeedd', blur: 8, position: 'top' }

  it('recolhido por padrão, com tudo no automático', () => {
    const html = render({ starter: 'oceano', image: '', dim: 50 })
    expect(html).toMatch(/<details class/)
    expect(html).not.toContain('<details open')
    expect(html).toContain('Personalizar as cores')
    expect(html.match(/aria-pressed="true"[^>]*><span[^>]*>Automática/g)).toHaveLength(3)
    expect(html).not.toContain('saturação e brilho')
  })

  it('cores escolhidas: seletor e HEX do fundo, da borda e do texto', () => {
    const html = render({ starter: '', image: '', dim: 50, custom })
    for (const label of ['Cor 1 do degradê', 'Cor da borda', 'Cor do texto']) expect(html).toContain(`aria-label="${label}: código HEX"`)
    expect(html).toContain('Direção do degradê')
  })

  it('imagem: opacidade, desfoque e as nove posições', () => {
    const html = render({ starter: '', image: IMAGE, dim: 60, custom })
    expect(html).toContain('aria-valuetext="40%"')
    expect(html).toContain('aria-valuetext="8 px"')
    expect(html).toMatch(/aria-pressed="true" aria-label="No alto"/)
    expect(html).toContain('aria-label="Embaixo, à direita"')
  })

  it('aviso só quando as cores atrapalham a leitura', () => {
    expect(render({ starter: '', image: '', dim: 50, custom })).not.toContain('difícil de ler')
    expect(render({ starter: '', image: '', dim: 50, custom: { colors: ['#102040'], text: '#152850' } })).toContain('difícil de ler')
  })

  it('restaurar o padrão: só com algo para restaurar', () => {
    const button = (theme: ServerTheme): string => /<button[^>]*>(?:(?!<button).)*Restaurar padrão/.exec(render(theme))![0]
    expect(button({ starter: '', image: '', dim: 50 })).toContain('disabled=""')
    expect(button({ starter: '', image: '', dim: 50, custom: { text: '#ffeedd' } })).not.toContain('disabled=""')
  })

  it('a prévia usa o tema do rascunho; sem fundo, o da pessoa', () => {
    expect(render({ starter: '', image: '', dim: 50, custom })).toContain('data-theme="custom-server-preview"')
    expect(render({ starter: '', image: '', dim: 50 })).not.toContain('custom-server-preview')
  })
})
