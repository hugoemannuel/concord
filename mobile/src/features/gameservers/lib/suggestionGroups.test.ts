import { groupLine, groupsOf, suggestersLine } from './suggestionGroups'

const group = {
  game: 'Minecraft',
  people: 3,
  requests: 4,
  last_at: '2026-12-23T18:00:00Z',
  spellings: ['Mine craft'],
  suggesters: [
    { user_id: 'u1', username: 'ana', display_name: 'Ana' },
    { user_id: 'u2', username: 'bia', display_name: '' }
  ]
}

describe('suggestionGroups', () => {
  it('usa os grupos do servidor; servidor antigo: cada sugestão é um jogo', () => {
    expect(groupsOf({ suggestions: [], groups: [group], can_view: true })).toEqual([group])
    const old = groupsOf({
      suggestions: [{ id: 's1', game: 'Valheim', user_id: 'u1', username: 'ana', display_name: 'Ana', created_at: '2026-12-10T15:04:00Z' }],
      can_view: true
    })
    expect(old).toEqual([
      { game: 'Valheim', people: 1, requests: 1, last_at: '2026-12-10T15:04:00Z', spellings: [], suggesters: [{ user_id: 'u1', username: 'ana', display_name: 'Ana' }] }
    ])
  })

  it('a linha do jogo: pessoas, pedidos (se alguém repetiu) e o último pedido', () => {
    const when = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(group.last_at))
    expect(groupLine(group)).toBe(`3 pessoas · 4 pedidos · último em ${when}`)
    expect(groupLine({ ...group, people: 1, requests: 1 })).toBe(`1 pessoa · último em ${when}`)
  })

  it('quem pediu, com "e mais"', () => {
    expect(suggestersLine(group)).toBe('Ana, @bia e mais 1')
    expect(suggestersLine({ ...group, people: 2 })).toBe('Ana, @bia')
  })
})
