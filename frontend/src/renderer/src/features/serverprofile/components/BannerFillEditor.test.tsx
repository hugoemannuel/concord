import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/lib/config', () => ({ IS_WEB: true, API_BASE_URL: '/api' }))

import { renderToStaticMarkup } from 'react-dom/server'
import type { ServerArt, ServerCard } from '../api/serverProfile'
import ArtPicker from './ArtPicker'
import BannerFillEditor from './BannerFillEditor'
import ServerCardView from './ServerCardView'

const render = (value: ServerArt): string =>
  renderToStaticMarkup(<BannerFillEditor label="Banner" value={value} onChange={vi.fn()} />)

describe('BannerFillEditor', () => {
  it('na paleta: só a escolha entre cor única e degradê, sem seletor aberto', () => {
    const html = render({ preset: 'azul', image: '' })
    expect(html).toContain('Cor única')
    expect(html).toContain('Degradê')
    expect(html).not.toContain('aria-pressed="true"')
    expect(html).not.toContain('saturação e brilho')
  })

  it('com imagem enviada: nenhuma cor própria marcada e o seletor fechado', () => {
    const html = render({ preset: '', image: '/api/server-profile-images/x', colors: ['#ff0000'] })
    expect(html).not.toContain('aria-pressed="true"')
    expect(html).not.toContain('saturação e brilho')
  })

  it('cor única: o seletor completo com a cor', () => {
    const html = render({ preset: 'vermelho', image: '', colors: ['#ff0000'] })
    expect(html).toContain('aria-label="Cor do banner: saturação e brilho"')
    expect(html).toContain('value="#ff0000"')
    expect(html).not.toContain('Direção do degradê')
  })

  it('degradê: as cores, mais uma, a direção e o ângulo', () => {
    const html = render({ preset: 'azul', image: '', colors: ['#ff0000', '#0000ff'], angle: 135 })
    expect(html).toContain('aria-label="Cor 1 (#ff0000)"')
    expect(html).toContain('aria-label="Cor 2 (#0000ff)"')
    expect(html).toContain('aria-label="Cor 1 do degradê: saturação e brilho"')
    expect(html).toContain('Mais uma cor')
    expect(html).toContain('aria-label="Para baixo e à direita"')
    expect(html).toContain('aria-valuetext="135°"')
    // Com duas cores não dá para tirar: o mínimo do degradê.
    expect(html).not.toContain('Tirar a cor')
  })

  it('com quatro cores: dá para tirar e não para acrescentar', () => {
    const html = render({ preset: '', image: '', colors: ['#000000', '#111111', '#222222', '#ffffff'], angle: 0 })
    expect(html).toContain('aria-label="Tirar a cor 1"')
    expect(html).not.toContain('Mais uma cor')
  })

  it('a marca da cor escolhida tem contraste com ela', () => {
    expect(render({ preset: '', image: '', colors: ['#ffffff', '#000000'], angle: 0 })).toMatch(/aria-pressed="true"[^>]*aria-label="Cor 1[^>]*text-black/)
    expect(render({ preset: '', image: '', colors: ['#000000', '#ffffff'], angle: 0 })).toMatch(/aria-pressed="true"[^>]*aria-label="Cor 1[^>]*text-white/)
  })
})

describe('ArtPicker com cor própria', () => {
  it('só o banner (custom) mostra a cor própria; a faixa continua só com a paleta', () => {
    const value = { preset: 'azul', image: '' }
    const banner = renderToStaticMarkup(<ArtPicker serverId="s1" label="Banner" value={value} onChange={vi.fn()} custom />)
    const strip = renderToStaticMarkup(<ArtPicker serverId="s1" label="Faixa" value={value} onChange={vi.fn()} />)
    expect(banner).toContain('Banner: cor própria')
    expect(strip).not.toContain('cor própria')
  })

  it('com cor livre nenhum degradê da paleta fica marcado (a reserva não aparece como escolha)', () => {
    const html = renderToStaticMarkup(
      <ArtPicker serverId="s1" label="Banner" value={{ preset: 'azul', image: '', colors: ['#1f97e6'] }} onChange={vi.fn()} custom />
    )
    expect(html).not.toContain('aria-label="Azul" aria-pressed="true"')
    expect(html).toMatch(/aria-pressed="true"[^>]*>(<svg[^>]*>.*?<\/svg>)?<span[^>]*>Cor única/)
  })
})

describe('ServerCardView com cor livre', () => {
  it('o banner do cartão desenha o degradê próprio', () => {
    const card: ServerCard = {
      server_id: 's1',
      locked: false,
      name: 'Salinha',
      member_count: 1,
      online_count: 1,
      is_member: true,
      profile: {
        banner: { preset: 'azul', image: '', colors: ['#ff0000', '#0000ff'], angle: 90 },
        traits: [],
        description: '',
        games: [],
        private: false,
        strip: { preset: '', image: '' },
        theme: { starter: '', image: '', dim: 50 },
        tag: null
      }
    }
    expect(renderToStaticMarkup(<ServerCardView card={card} />)).toContain(
      'background-image:linear-gradient(90deg, #ff0000, #0000ff)'
    )
  })
})
