import { describe, expect, it } from 'vitest'
import { applyReactionAdd, applyReactionRemove, hasUserReacted } from './reactions'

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
