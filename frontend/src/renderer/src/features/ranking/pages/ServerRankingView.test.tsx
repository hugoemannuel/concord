import { vi, describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ServerRanking, ServerRankingEntry } from '../api/serverRanking'
import { ServerRankingView } from './ServerRankingView'

// A animação puxa o áudio da call (AudioWorkletNode não existe no Node).
vi.mock('../../serverlevel/lib/serverLevelUpStart', () => ({ playServerLevelOf: vi.fn() }))

const entry = (position: number, over: Partial<ServerRankingEntry> = {}): ServerRankingEntry => ({
  position,
  server_id: `s${position}`,
  name: `Servidor ${position}`,
  icon_url: null,
  hidden: false,
  is_member: false,
  member_count: 12,
  level: 20 - position,
  xp: 50000 - position * 1000,
  ...over
})

const render = (ranking: ServerRanking | null, over: { loading?: boolean; error?: string | null } = {}): string =>
  renderToStaticMarkup(
    <ServerRankingView ranking={ranking} loading={over.loading ?? false} error={over.error ?? null} onRetry={() => {}} />
  )

describe('ServerRankingView', () => {
  it('pódio 2º, 1º, 3º e lista do 4º em diante, com nível, XP e membros', () => {
    const html = render({ entries: [1, 2, 3, 4, 5].map((p) => entry(p)), mine: [] })
    const order = ['Servidor 2', 'Servidor 1', 'Servidor 3', 'Servidor 4', 'Servidor 5'].map((n) => html.indexOf(n))
    expect(order.every((p) => p > 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(html).toContain('aria-label="Pódio"')
    expect(html).toContain('aria-label="Classificação"')
    expect(html).toContain('Nv. 16')
    expect(html).toContain('46.000 XP')
    expect(html).toContain('12 membros')
  })

  it('servidor visível: o ícone e o nome abrem o perfil, e o selo toca a animação do nível', () => {
    const html = render({ entries: [1, 2, 3, 4].map((p) => entry(p)), mine: [] })
    for (const p of [1, 4]) {
      expect(html).toContain(`aria-label="Abrir o perfil de Servidor ${p}"`)
      expect(html).toContain(`aria-label="Ver a animação do nível ${20 - p} de Servidor ${p}"`)
    }
    expect(html).toMatch(/data-tier="[^"]+"/)
  })

  it('servidor oculto: nem perfil nem animação', () => {
    const html = render({
      entries: [1, 2, 3].map((p) => entry(p)).concat(entry(4, { hidden: true, server_id: '', name: '', icon_url: null })),
      mine: []
    })
    expect(html).not.toContain('Abrir o perfil de Servidor oculto')
    expect(html).not.toContain('de Servidor oculto"')
    expect(html).toContain('Nv. 16')
  })

  it('linha oculta: "Servidor oculto", sem imagem', () => {
    const html = render({
      entries: [1, 2, 3].map((p) => entry(p)).concat(entry(4, { hidden: true, server_id: '', name: '', icon_url: null })),
      mine: []
    })
    expect(html).toContain('Servidor oculto')
    expect(html).not.toContain('<img')
  })

  it('o banner de cada servidor aparece no pódio e na lista (#907); sem banner, linha lisa', () => {
    const banner = (id: number): { preset: string; image: string } => ({ preset: '', image: `/api/server-profile-images/banner-${id}` })
    const html = render({ entries: [entry(1, { banner: banner(1) }), entry(2), entry(3), entry(4, { banner: banner(4) }), entry(5, { banner: null })], mine: [] })
    expect(html).toContain('banner-1')
    expect(html).toContain('banner-4')
    expect(html.match(/data-rank-art/g)).toHaveLength(2)
  })

  it('meus servidores no pé', () => {
    const html = render({
      entries: [entry(1)],
      mine: [
        { server_id: 'a', name: 'Salinha', icon_url: null, position: 2, level: 9, xp: 5 },
        { server_id: 'b', name: 'Futebol', icon_url: null, position: 7, level: 3, xp: 1 }
      ]
    })
    expect(html).toContain('Seus servidores')
    expect(html).toContain('Salinha · 2º')
    expect(html).toContain('Futebol · 7º')
  })

  it('vazio, carregando e erro', () => {
    expect(render({ entries: [], mine: [] })).toContain('Nenhum servidor no rank ainda.')
    expect(render(null, { loading: true })).toContain('Carregando o ranking…')
    const err = render(null, { error: 'Não foi possível carregar o rank de servidores.' })
    expect(err).toContain('Não foi possível carregar o rank de servidores.')
    expect(err).toContain('Tentar de novo')
  })

  it('cabe em 360 px: sem largura fixa', () => {
    const html = render({ entries: [1, 2, 3, 4].map((p) => entry(p)), mine: [] })
    expect(html).toContain('min-w-0')
    expect(html).not.toMatch(/w-\[\d+px\]/)
  })
})
