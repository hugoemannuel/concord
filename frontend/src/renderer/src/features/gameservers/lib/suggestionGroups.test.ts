import { describe, expect, it } from 'vitest'
import type { GameSuggestionGroup, GameSuggestionsView } from '../api/gameSuggestions'
import {
  barPercent,
  filterGroups,
  groupsOf,
  hiddenSuggesters,
  peopleLabel,
  requestsLabel,
  summaryLabel
} from './suggestionGroups'

const group = (over: Partial<GameSuggestionGroup> = {}): GameSuggestionGroup => ({
  game: 'Minecraft',
  people: 3,
  requests: 4,
  last_at: '2026-12-23T18:00:00Z',
  spellings: ['Mine craft'],
  suggesters: [{ user_id: 'u1', username: 'ana', display_name: 'Ana' }],
  ...over
})

describe('peopleLabel e requestsLabel', () => {
  it('singular e plural', () => {
    expect(peopleLabel(1)).toBe('1 pessoa')
    expect(peopleLabel(18)).toBe('18 pessoas')
  })
  it('pedidos só aparecem quando alguém pediu mais de uma vez', () => {
    expect(requestsLabel(group({ people: 3, requests: 3 }))).toBeNull()
    expect(requestsLabel(group({ people: 3, requests: 4 }))).toBe('4 pedidos')
  })
})

describe('summaryLabel', () => {
  it('quantas sugestões e quantos jogos', () => {
    expect(summaryLabel(70, 35)).toBe('70 sugestões · 35 jogos')
    expect(summaryLabel(1, 1)).toBe('1 sugestão · 1 jogo')
  })
})

describe('filterGroups', () => {
  const list = [group(), group({ game: 'Pokémon Go', spellings: [] }), group({ game: 'Roblox', spellings: ['Robolx'] })]
  it('sem busca, todos', () => {
    expect(filterGroups(list, '  ')).toHaveLength(3)
  })
  it('acha pelo nome ou por outra grafia, sem acento nem maiúscula', () => {
    expect(filterGroups(list, 'POKEMON').map((g) => g.game)).toEqual(['Pokémon Go'])
    expect(filterGroups(list, 'robolx').map((g) => g.game)).toEqual(['Roblox'])
    expect(filterGroups(list, 'craft').map((g) => g.game)).toEqual(['Minecraft'])
  })
})

describe('barPercent e hiddenSuggesters', () => {
  it('a barra é proporcional ao mais pedido, com um mínimo visível', () => {
    expect(barPercent(20, 20)).toBe(100)
    expect(barPercent(10, 20)).toBe(50)
    expect(barPercent(1, 200)).toBe(4)
    expect(barPercent(0, 0)).toBe(0)
  })
  it('quantas pessoas ficaram fora da lista', () => {
    expect(hiddenSuggesters(group({ people: 3 }))).toBe(2)
    expect(hiddenSuggesters(group({ people: 1 }))).toBe(0)
  })
})

describe('groupsOf', () => {
  it('usa os grupos do servidor', () => {
    const view: GameSuggestionsView = { suggestions: [], groups: [group()], total: 4, can_view: true }
    expect(groupsOf(view)).toEqual({ groups: [group()], total: 4 })
  })
  it('servidor de antes do agrupamento: cada sugestão vira um jogo', () => {
    const view = {
      suggestions: [{ id: 's1', game: 'Valheim', user_id: 'u1', username: 'ana', display_name: 'Ana', created_at: '2026-12-10T15:04:00Z' }],
      can_view: true
    } as GameSuggestionsView
    expect(groupsOf(view)).toEqual({
      total: 1,
      groups: [
        {
          game: 'Valheim',
          people: 1,
          requests: 1,
          last_at: '2026-12-10T15:04:00Z',
          spellings: [],
          suggesters: [{ user_id: 'u1', username: 'ana', display_name: 'Ana' }]
        }
      ]
    })
  })
})
