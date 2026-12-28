import { isEveryoneMention, mentionedUserId } from './mentionUser'

describe('mentionedUserId', () => {
  it('procura no servidor, em mim e nas pessoas conhecidas, sem diferenciar maiúsculas', () => {
    const sources = { members: [{ user_id: 'u1', username: 'Ana' }], me: { id: 'eu', username: 'nick' }, people: [{ id: 'u2', username: 'bia' }] }
    expect(mentionedUserId('ana', sources)).toBe('u1')
    expect(mentionedUserId('NICK', sources)).toBe('eu')
    expect(mentionedUserId('bia', sources)).toBe('u2')
    expect(mentionedUserId('caio', sources)).toBeNull()
  })

  it('@all, @here e @everyone não são pessoas', () => {
    expect(['all', 'Here', 'everyone', 'ana'].map(isEveryoneMention)).toEqual([true, true, true, false])
  })
})
