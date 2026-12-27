import { vi, describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { Ranking, RankingEntry } from '../api/ranking'
import RankingPage, { RankingView } from './Ranking'

// A animação puxa o áudio da call (AudioWorkletNode não existe no Node).
vi.mock('../../serverlevel/lib/serverLevelUpStart', () => ({ playServerLevelOf: vi.fn() }))

const entry = (position: number): RankingEntry => ({
  position,
  user_id: `u${position}`,
  username: `user${position}`,
  relationship: 'friend',
  display_name: `Pessoa ${position}`,
  avatar_url: null,
  name_style: { font: 'default', effect: 'solid', colors: [] },
  level: 50 - position,
  xp: 100000 - position * 1000
})
const list = (n: number): Ranking['entries'] => Array.from({ length: n }, (_, i) => entry(i + 1))

const render = (over: Partial<Parameters<typeof RankingView>[0]> = {}): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <RankingView ranking={null} loading={false} error={null} onRetry={() => {}} {...over} />
    </MemoryRouter>
  )

const hidden = (position: number): RankingEntry => ({
  ...entry(position),
  user_id: '',
  username: '',
  display_name: '',
  relationship: 'none',
  hidden: true
})

describe('RankingView', () => {
  it('Pessoa oculta: no pódio e na lista, sem nome, sem foto e sem abrir perfil', () => {
    const entries = [entry(1), hidden(2), entry(3), hidden(4), entry(5)]
    const html = render({ ranking: { entries, me: null } })
    expect(html.match(/Pessoa oculta/g)?.length).toBe(2)
    expect(html).toContain('#4')
    expect(html).toContain('Nv 46')
    expect(html.match(/<button/g)?.length).toBe(3)
  })

  it('mostra o pódio na ordem 2º, 1º, 3º e a lista do 4º em diante', () => {
    const html = render({ ranking: { entries: list(6), me: null } })
    const order = ['Pessoa 2', 'Pessoa 1', 'Pessoa 3', 'Pessoa 4', 'Pessoa 6']
    const positions = order.map((n) => html.indexOf(n))
    expect(positions.every((p) => p > 0)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
    expect(html).toContain('aria-label="Pódio"')
    expect(html).toContain('#4')
    expect(html).toContain('Nv 46')
    expect(html).toContain('96.000 XP')
  })

  it('a faixa de cada pessoa aparece no pódio e na lista (#907), menos na Pessoa oculta', () => {
    const plate = (e: RankingEntry): RankingEntry => ({ ...e, nameplate_url: `/api/profile-media/faixa-${e.position}` })
    const entries = [entry(1), entry(2), entry(3), entry(4), hidden(5), entry(6)].map(plate)
    const html = render({ ranking: { entries: [...entries.slice(0, 5), entry(6)], me: null } })
    for (const p of [1, 2, 3, 4]) expect(html).toContain(`faixa-${p}`)
    expect(html).not.toContain('faixa-5')
    // Sem faixa, a linha continua lisa.
    expect(html.match(/data-rank-art/g)).toHaveLength(4)
  })

  it('só pódio quando há menos de 4 pessoas (sem lista abaixo)', () => {
    const html = render({ ranking: { entries: list(3), me: null } })
    expect(html).not.toContain('aria-label="Classificação"')
  })

  it('mostra "Sua posição" mesmo fora do top 100', () => {
    const html = render({
      ranking: { entries: list(100), me: { position: 250, level: 7, xp: 1234 } }
    })
    expect(html).toContain('Sua posição: #250')
    expect(html).toContain('Nv 7')
  })

  it('sem XP, convida a entrar numa call', () => {
    const html = render({ ranking: { entries: list(4), me: null } })
    expect(html).toContain('Fique em call para entrar no ranking')
  })

  it('estado vazio', () => {
    const html = render({ ranking: { entries: [], me: null } })
    expect(html).toContain('Ninguém no ranking ainda')
    expect(html).not.toContain('Sua posição')
  })

  it('carregando mostra o skeleton acessível', () => {
    expect(render({ loading: true })).toContain('Carregando o ranking…')
  })

  it('erro mostra a mensagem e o botão de tentar de novo', () => {
    const html = render({ error: 'Não foi possível carregar o ranking.' })
    expect(html).toContain('Não foi possível carregar o ranking.')
    expect(html).toContain('Tentar de novo')
  })

  it('cabe em 360 px: coluna única, sem largura fixa', () => {
    const html = render({ ranking: { entries: list(5), me: null } })
    expect(html).toContain('min-w-0')
    expect(html).not.toMatch(/w-\[\d+px\]/)
  })
})

describe('Ranking (abas)', () => {
  const page = (url: string): string =>
    renderToStaticMarkup(
      <MemoryRouter initialEntries={[url]}>
        <RankingPage />
      </MemoryRouter>
    )

  it('sem ?aba abre Pessoas, com as duas abas e o painel ligado à aba', () => {
    const html = page('/ranking')
    expect(html).toContain('role="tablist"')
    expect(html).toMatch(/id="rank-aba-pessoas"[^>]*aria-selected="true"/)
    expect(html).toMatch(/id="rank-aba-servidores"[^>]*aria-selected="false"/)
    expect(html).toContain('role="tabpanel"')
    expect(html).toContain('aria-labelledby="rank-aba-pessoas"')
  })

  it('?aba=servidores abre a aba Servidores', () => {
    const html = page('/ranking?aba=servidores')
    expect(html).toMatch(/id="rank-aba-servidores"[^>]*aria-selected="true"/)
    expect(html).toContain('aria-labelledby="rank-aba-servidores"')
  })
})
