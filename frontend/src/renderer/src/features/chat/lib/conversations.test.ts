import { describe, expect, it } from 'vitest'
import {
  conversationRoute,
  conversationTitle,
  otherMembers,
  removeMemberTitle,
  sanitizeConversations,
  shortConversationTitle
} from './conversations'

const ana = { id: 'a', username: 'ana', display_name: 'Ana' }
const bia = { id: 'b', username: 'bia', display_name: '' }
const caio = { id: 'c', username: 'caio', display_name: 'Caio' }

describe('conversationTitle', () => {
  it('DM 1:1 mostra a outra pessoa', () => {
    expect(conversationTitle({ id: '1', type: 'dm', name: '', members: [ana, bia] }, 'a')).toBe(
      'bia'
    )
  })

  it('grupo com nome usa o nome', () => {
    expect(
      conversationTitle({ id: '1', type: 'group', name: ' Galera ', members: [ana, bia] }, 'a')
    ).toBe('Galera')
  })

  it('grupo sem nome lista os outros', () => {
    expect(
      conversationTitle({ id: '1', type: 'group', name: '', members: [ana, bia, caio] }, 'a')
    ).toBe('bia, Caio')
  })
})

describe('shortConversationTitle', () => {
  const people = Array.from({ length: 25 }, (_, i) => ({ id: `p${i}`, username: `p${i}`, display_name: `P${i}` }))
  const group = (members: typeof people, name = ''): Parameters<typeof shortConversationTitle>[0] => ({
    id: '1',
    type: 'group',
    name,
    members
  })

  it('grupo de 25 sem nome: os três primeiros e quantos faltam', () => {
    expect(shortConversationTitle(group(people), 'p0')).toBe('P1, P2, P3 e mais 21')
  })

  it('pouca gente ou com nome: o título de sempre', () => {
    expect(shortConversationTitle(group(people.slice(0, 5)), 'p0')).toBe('P1, P2, P3, P4')
    expect(shortConversationTitle(group(people, 'Galera'), 'p0')).toBe('Galera')
  })
})

describe('conversationRoute', () => {
  it('DM vai pelo id da pessoa e grupo pelo da conversa', () => {
    expect(conversationRoute({ id: 'x', type: 'dm', name: '', members: [ana, bia] }, 'a')).toBe(
      '/dm/b'
    )
    expect(conversationRoute({ id: 'x', type: 'group', name: '', members: [ana, bia] }, 'a')).toBe(
      '/dm/c/x'
    )
  })
})

it('otherMembers tira você', () => {
  expect(otherMembers({ id: '1', type: 'group', name: '', members: [ana, bia] }, 'a')).toEqual([
    bia
  ])
})

describe('sanitizeConversations', () => {
  it('resposta que não é lista vira lista vazia', () => {
    expect(sanitizeConversations(null)).toEqual([])
    expect(sanitizeConversations({ error: 'x' })).toEqual([])
  })

  it('tira linhas null ou sem id e membros inválidos', () => {
    const out = sanitizeConversations([
      null,
      { type: 'dm' },
      { id: 'g', type: 'group', name: 'Galera', members: [ana, null, { username: 'x' }] }
    ])
    expect(out.map((c) => c.id)).toEqual(['g'])
    expect(out[0].members).toEqual([ana])
  })

  it('grupo sem other_user nem members não quebra título nem rota', () => {
    const [g] = sanitizeConversations([{ id: 'g', type: 'group' }])
    expect(g.members).toEqual([])
    expect(g.other_user).toBeUndefined()
    expect(conversationTitle(g, 'a')).toBe('Grupo sem nome')
    expect(conversationRoute(g, 'a')).toBe('/dm/c/g')
  })

  it('DM com other_user sem id cai na rota da conversa', () => {
    const [dm] = sanitizeConversations([{ id: 'x', other_user: {} }])
    expect(dm.type).toBe('dm')
    expect(dm.other_user).toBeUndefined()
    expect(conversationTitle(dm, 'a')).toBe('Mensagem direta')
    expect(conversationRoute(dm, 'a')).toBe('/dm/c/x')
  })

  it('mantém DM válida como veio', () => {
    const [dm] = sanitizeConversations([
      { id: 'x', type: 'dm', name: '', other_user: bia, members: [ana, bia], unread_count: 3 }
    ])
    expect(dm.other_user).toEqual(bia)
    expect(dm.unread_count).toBe(3)
    expect(conversationRoute(dm, 'a')).toBe('/dm/b')
  })
})

describe('removeMemberTitle', () => {
  it('usa o nome de exibição, ou o @ se não houver', () => {
    expect(removeMemberTitle({ id: 'a', display_name: 'Ana Souza', username: 'ana' })).toBe(
      'Remover Ana Souza do grupo'
    )
    expect(removeMemberTitle({ id: 'a', display_name: '', username: 'ana' })).toBe('Remover ana do grupo')
  })

  it('sem ninguém escolhido, o título é vazio (o aviso está fechado, não mostra "undefined")', () => {
    expect(removeMemberTitle(null)).toBe('')
  })
})

describe('com os apelidos que dei a amigos', () => {
  const nicknames = { b: 'Bibi' }
  it('na DM, no grupo sem nome e no aviso de remover; o nome do grupo não muda', () => {
    const conv = { id: '1', name: '', members: [ana, bia, caio] }
    expect(conversationTitle({ ...conv, type: 'dm', other_user: bia }, 'a', nicknames)).toBe('Bibi')
    expect(conversationTitle({ ...conv, type: 'group' }, 'a', nicknames)).toBe('Bibi, Caio')
    expect(conversationTitle({ ...conv, type: 'group', name: 'Galera' }, 'a', nicknames)).toBe('Galera')
    expect(conversationTitle({ ...conv, type: 'group' }, 'a', nicknames)).toBe(
      shortConversationTitle({ ...conv, type: 'group' }, 'a', nicknames)
    )
    const many = [ana, bia, caio, { ...caio, id: 'd' }, { ...caio, id: 'e' }, { ...caio, id: 'f' }]
    expect(shortConversationTitle({ ...conv, type: 'group', members: many }, 'a', nicknames)).toBe(
      'Bibi, Caio, Caio e mais 2'
    )
    expect(removeMemberTitle(bia, nicknames)).toBe('Remover Bibi do grupo')
  })
})
