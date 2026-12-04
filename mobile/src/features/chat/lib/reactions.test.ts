import { ApiError } from '../../../shared/api/client'
import { applyReactionAdd, applyReactionRemove, canAddReaction, hasReacted, isReactionLimitError } from './reactions'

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
