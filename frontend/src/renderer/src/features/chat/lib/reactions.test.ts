import { describe, expect, it } from 'vitest'
import {
  applyReactionAdd,
  applyReactionRemove,
  hasUserReacted,
  myReactionForm,
  nextReactionForm,
  startsSuper
} from './reactions'

describe('reações da mensagem', () => {
  it('adiciona reação nova e agrega usuários sem duplicar', () => {
    let reactions = applyReactionAdd(undefined, '👍', 'u1')
    expect(reactions).toEqual([{ emoji: '👍', count: 1, user_ids: ['u1'] }])

    // Idempotente para o mesmo usuário
    reactions = applyReactionAdd(reactions, '👍', 'u1')
    expect(reactions).toEqual([{ emoji: '👍', count: 1, user_ids: ['u1'] }])

    // Segundo usuário no mesmo emoji
    reactions = applyReactionAdd(reactions, '👍', 'u2')
    expect(reactions).toEqual([{ emoji: '👍', count: 2, user_ids: ['u1', 'u2'] }])
    expect(hasUserReacted(reactions, '👍', 'u2')).toBe(true)
    expect(hasUserReacted(reactions, '❤️', 'u2')).toBe(false)
  })

  it('remove reação de um usuário e exclui o grupo quando zera', () => {
    let reactions = [
      { emoji: '👍', count: 2, user_ids: ['u1', 'u2'] },
      { emoji: '🔥', count: 1, user_ids: ['u1'] }
    ]

    reactions = applyReactionRemove(reactions, '👍', 'u1')
    expect(reactions).toEqual([
      { emoji: '👍', count: 1, user_ids: ['u2'] },
      { emoji: '🔥', count: 1, user_ids: ['u1'] }
    ])

    reactions = applyReactionRemove(reactions, '👍', 'u2')
    expect(reactions).toEqual([{ emoji: '🔥', count: 1, user_ids: ['u1'] }])
  })
})

describe('super reação', () => {
  const ana = { emoji: '👍', count: 1, user_ids: ['ana'] }

  it('conta uma vez só e guarda quem mandou super', () => {
    expect(applyReactionAdd([ana], '👍', 'bia', true)).toEqual([
      { emoji: '👍', count: 2, user_ids: ['ana', 'bia'], super_user_ids: ['bia'] }
    ])
  })

  it('reagir com a outra forma troca, sem somar', () => {
    const boosted = applyReactionAdd([ana], '👍', 'ana', true)
    expect(boosted).toEqual([{ ...ana, super_user_ids: ['ana'] }])
    expect(applyReactionAdd(boosted, '👍', 'ana', true)).toBe(boosted)
    expect(applyReactionAdd(boosted, '👍', 'ana')).toEqual([ana])
  })

  it('tirar a reação tira também da lista de super', () => {
    const both = applyReactionAdd(applyReactionAdd([ana], '👍', 'ana', true), '👍', 'bia', true)
    expect(applyReactionRemove(both, '👍', 'ana')).toEqual([
      { emoji: '👍', count: 1, user_ids: ['bia'], super_user_ids: ['bia'] }
    ])
  })

  it('a minha forma em cada emoji', () => {
    const boosted = applyReactionAdd([ana], '👍', 'bia', true)
    expect(myReactionForm(boosted, '👍', 'ana')).toBe('normal')
    expect(myReactionForm(boosted, '👍', 'bia')).toBe('super')
    expect(myReactionForm(boosted, '👍', 'caio')).toBeNull()
    expect(myReactionForm(undefined, '👍', 'ana')).toBeNull()
  })

  it.each([
    [null, 'toggle', 'normal'],
    ['normal', 'toggle', null],
    ['super', 'toggle', null],
    [null, 'super', 'super'],
    ['normal', 'super', 'super'],
    ['super', 'super', null],
    ['super', 'normal', 'normal'],
    ['normal', 'normal', null]
  ] as const)('eu com %s, peço %s: fica %s', (current, want, next) => {
    expect(nextReactionForm(current, want)).toBe(next)
  })

  it('só estoura quando a pessoa passa a ser super', () => {
    const boosted = applyReactionAdd([ana], '👍', 'ana', true)
    expect(startsSuper([ana], '👍', 'ana')).toBe(true)
    expect(startsSuper([], '👍', 'ana')).toBe(true)
    expect(startsSuper(boosted, '👍', 'ana')).toBe(false)
  })
})
