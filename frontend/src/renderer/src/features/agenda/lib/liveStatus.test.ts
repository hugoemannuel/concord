import { expect, it } from 'vitest'
import { myStatusIn } from './liveStatus'

it('só a minha presença, com um status que eu posso ter escolhido', () => {
  const presence = (user_id: string, status: unknown): Parameters<typeof myStatusIn>[0] => ({
    type: 'presence:update',
    payload: { user_id, status }
  })
  expect(myStatusIn(presence('eu', 'dnd'), 'eu')).toBe('dnd')
  expect(myStatusIn(presence('outra', 'online'), 'eu')).toBeNull()
  // "offline" é o que os outros veem de quem está invisível: não diz o que escolhi.
  expect(myStatusIn(presence('eu', 'offline'), 'eu')).toBeNull()
  expect(myStatusIn({ type: 'presence:update', payload: null }, 'eu')).toBeNull()
  expect(myStatusIn({ type: 'typing', payload: { user_id: 'eu', status: 'dnd' } }, 'eu')).toBeNull()
})
