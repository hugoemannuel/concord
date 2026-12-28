import { messageToken, reactionToken } from './customEmoji'

it('tokens iguais aos do desktop', () => {
  expect(messageToken({ id: 'a', name: 'gato' })).toBe('<:gato:a>')
  expect(reactionToken('a')).toBe('<:a>')
})
