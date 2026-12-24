import { nextReactionForm, startsSuper } from './reactions'

describe('forma da reação', () => {
  it('toque no chip põe normal ou tira; pedir a forma que já tenho tira; a outra troca', () => {
    expect(nextReactionForm(null, 'toggle')).toBe('normal')
    expect(nextReactionForm('super', 'toggle')).toBeNull()
    expect(nextReactionForm('super', 'super')).toBeNull()
    expect(nextReactionForm('normal', 'super')).toBe('super')
    expect(nextReactionForm('super', 'normal')).toBe('normal')
  })

  it('só anima a super que a pessoa ainda não tinha', () => {
    const boosted = [{ emoji: '🔥', count: 1, user_ids: ['ana'], super_user_ids: ['ana'] }]
    expect(startsSuper(boosted, '🔥', 'ana')).toBe(false)
    expect(startsSuper(boosted, '🔥', 'bia')).toBe(true)
    expect(startsSuper(null, '🔥', 'ana')).toBe(true)
  })
})
