import { ApiError } from '../../../shared/api/client'
import { applyReactionAdd, applyReactionRemove, canAddReaction, hasReacted, hasSuperReacted, isReactionLimitError, reactionCountText } from './reactions'

describe('reações', () => {
  it('a primeira de um emoji cria o chip', () => {
    expect(applyReactionAdd(undefined, '👍', 'u1')).toEqual([{ emoji: '👍', count: 1, user_ids: ['u1'] }])
  })

  it('somar é idempotente: o evento do servidor depois do clique não conta duas vezes', () => {
    const once = applyReactionAdd([], '👍', 'u1')
    expect(applyReactionAdd(once, '👍', 'u1')).toBe(once)
    expect(applyReactionAdd(once, '👍', 'u2')).toEqual([{ emoji: '👍', count: 2, user_ids: ['u1', 'u2'] }])
  })

  it('tirar a última some com o chip; de quem não reagiu não muda nada', () => {
    const one = [{ emoji: '🔥', count: 1, user_ids: ['u1'] }]
    expect(applyReactionRemove(one, '🔥', 'u2')).toBe(one)
    expect(applyReactionRemove(one, '🔥', 'u1')).toEqual([])
    const two = [{ emoji: '🔥', count: 2, user_ids: ['u1', 'u2'] }]
    expect(applyReactionRemove(two, '🔥', 'u1')).toEqual([{ emoji: '🔥', count: 1, user_ids: ['u2'] }])
  })

  it('hasReacted diz se a pessoa já reagiu com o emoji', () => {
    const list = [{ emoji: '😂', count: 1, user_ids: ['u1'] }]
    expect(hasReacted(list, '😂', 'u1')).toBe(true)
    expect(hasReacted(list, '😂', 'u2')).toBe(false)
    expect(hasReacted(null, '😂', 'u1')).toBe(false)
    expect(hasReacted(list, '😂', undefined)).toBe(false)
  })

  it('limite de 20 emojis diferentes: um novo não entra, um que já está sim', () => {
    const twenty = Array.from({ length: 20 }, (_, i) => ({ emoji: `e${i}`, count: 1, user_ids: ['x'] }))
    expect(canAddReaction(twenty, 'novo')).toBe(false)
    expect(canAddReaction(twenty, 'e3')).toBe(true)
    expect(canAddReaction(twenty.slice(1), 'novo')).toBe(true)
  })

  it('reconhece o 409 de reações demais', () => {
    expect(isReactionLimitError(new ApiError(409, 'x', 'too_many_reactions'))).toBe(true)
    expect(isReactionLimitError(new ApiError(409, 'x', 'outro'))).toBe(false)
  })
})

describe('super reação', () => {
  const ana = { emoji: '👍', count: 1, user_ids: ['ana'] }

  it('conta uma vez só; a outra forma troca, sem somar', () => {
    const boosted = applyReactionAdd([ana], '👍', 'ana', true)
    expect(boosted).toEqual([{ ...ana, super_user_ids: ['ana'] }])
    expect(hasSuperReacted(boosted, '👍', 'ana')).toBe(true)
    expect(applyReactionAdd(boosted, '👍', 'ana', true)).toBe(boosted)
    expect(applyReactionAdd(boosted, '👍', 'ana')).toEqual([ana])
  })

  it('tirar sai também da lista de super', () => {
    const both = applyReactionAdd(applyReactionAdd([ana], '👍', 'ana', true), '👍', 'bia', true)
    expect(applyReactionRemove(both, '👍', 'ana')).toEqual([{ emoji: '👍', count: 1, user_ids: ['bia'], super_user_ids: ['bia'] }])
  })

  it('texto da contagem', () => {
    expect(reactionCountText(1, 0)).toBe('1 reação')
    expect(reactionCountText(3, 2)).toBe('3 reações, 2 super')
  })
})
