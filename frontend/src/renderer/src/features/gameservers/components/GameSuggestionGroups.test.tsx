import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { GameSuggestionGroup } from '../api/gameSuggestions'
import { GameSuggestionGroupsView } from './GameSuggestionGroups'

const minecraft: GameSuggestionGroup = {
  game: 'Minecraft',
  people: 18,
  requests: 19,
  last_at: '2026-12-23T18:00:00Z',
  spellings: ['Mine craft', 'Minecraft bedrock'],
  suggesters: [
    { user_id: 'u1', username: 'ana', display_name: 'Ana' },
    { user_id: 'u2', username: 'bia', display_name: 'Bia' }
  ]
}
const valheim: GameSuggestionGroup = { ...minecraft, game: 'Valheim', people: 1, requests: 1, spellings: [], suggesters: [minecraft.suggesters[0]] }

const render = (groups: GameSuggestionGroup[], total = 20, query = ''): string =>
  renderToStaticMarkup(<GameSuggestionGroupsView groups={groups} total={total} query={query} onQuery={() => {}} />)

describe('GameSuggestionGroupsView', () => {
  it('um jogo por linha, com quantas pessoas pediram e o resumo', () => {
    const html = render([minecraft, valheim])
    expect(html).toContain('20 sugestões · 2 jogos')
    expect(html).toContain('Minecraft')
    expect(html).toContain('18 pessoas')
    expect(html).toContain('19 pedidos')
    expect(html).toContain('1 pessoa<')
    expect(html.match(/<details/g)).toHaveLength(2)
  })

  it('ao abrir: as outras grafias e quem pediu, com "e mais"', () => {
    const html = render([minecraft])
    expect(html).toContain('Também escrito como: Mine craft, Minecraft bedrock')
    expect(html).toContain('Ana')
    expect(html).toContain('@bia')
    expect(html).toContain('e mais 16')
  })

  it('a busca filtra; sem resultado, avisa', () => {
    expect(render([minecraft, valheim], 20, 'valh')).not.toContain('>Minecraft<')
    expect(render([minecraft, valheim], 20, 'zzz')).toContain('Nenhum jogo encontrado.')
  })

  it('sem nenhuma sugestão', () => {
    expect(render([], 0)).toContain('Nenhuma sugestão ainda.')
  })
})
