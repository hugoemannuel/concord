import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { GameSuggestionsView } from '../api/gameSuggestions'
import { GameServersPageView } from './GameServersPage'

vi.mock('../api/gameSuggestions', () => ({ sendGameSuggestion: vi.fn(), fetchGameSuggestions: vi.fn() }))

const render = (suggestions: GameSuggestionsView | null): string =>
  renderToStaticMarkup(<GameServersPageView suggestions={suggestions} onCopy={() => {}} />)

const view = (over: Partial<GameSuggestionsView> = {}): GameSuggestionsView => ({ suggestions: [], can_view: false, ...over })

describe('GameServersPageView', () => {
  it('título, introdução, os servidores e a caixa de sugestão no fim', () => {
    const html = render(null)
    expect(html).toContain('Servidores de Jogos')
    expect(html).toContain('Servidores da Salinha para jogar com a galera. Copie o endereço e entre pelo jogo.')
    expect(html).toContain('mine-salinha.bhrx.com.br')
    expect(html).toContain('terraria-salinha.bhrx.com.br')
    expect(html).toContain('cobbleverse-salinha.bhrx.com.br')
    expect(html).toContain('Baixar instalador de mods')
    expect(html.indexOf('Qual jogo você quer ver por aqui?')).toBeGreaterThan(html.indexOf('cobbleverse-salinha'))
  })

  it('quem não é do time não vê as sugestões recebidas', () => {
    expect(render(null)).not.toContain('Sugestões recebidas')
    expect(render(view())).not.toContain('Sugestões recebidas')
  })

  it('o time vê as sugestões agrupadas por jogo', () => {
    const html = render(
      view({
        can_view: true,
        total: 3,
        groups: [
          {
            game: 'Minecraft',
            people: 2,
            requests: 3,
            last_at: '2026-12-11T13:05:00Z',
            spellings: ['Mine craft'],
            suggesters: [{ user_id: 'u1', username: 'ana', display_name: 'Ana' }]
          }
        ]
      })
    )
    expect(html).toContain('Sugestões recebidas')
    expect(html).toContain('3 sugestões · 1 jogo')
    expect(html).toContain('2 pessoas')
    expect(html).toContain('@ana')
  })

  it('servidor antigo (sem grupos): cada sugestão vira um jogo', () => {
    const html = render(
      view({
        can_view: true,
        suggestions: [
          { id: 's1', game: 'Valheim', user_id: 'u1', username: 'ana', display_name: 'Ana', created_at: '2026-12-11T13:05:00Z' }
        ]
      })
    )
    expect(html).toContain('Sugestões recebidas')
    expect(html).toContain('Valheim')
    expect(html).toContain('Ana')
    expect(html).toContain('@ana')
    expect(html).toMatch(/\d{2}\/12/)
  })

  it('o time sem nenhuma sugestão ainda', () => {
    expect(render(view({ can_view: true }))).toContain('Nenhuma sugestão ainda.')
  })

  it('cabe em 360 px: uma coluna e duas a partir do md', () => {
    const html = render(null)
    expect(html).toContain('grid-cols-1')
    expect(html).toContain('md:grid-cols-2')
  })
})
