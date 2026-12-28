import { useAuthStore } from '../../auth/store/authStore'
import { replyDrafts, textDrafts } from './drafts'

describe('rascunhos por sala', () => {
  beforeEach(() => useAuthStore.setState({ user: { id: 'eu' } as never }))

  it('cada sala guarda o seu', () => {
    textDrafts.update('channel:a', 'oi')
    textDrafts.update('channel:b', (t) => `${t}e aí`)
    expect(textDrafts.get('channel:a')).toBe('oi')
    expect(textDrafts.get('channel:b')).toBe('e aí')
  })

  it('trocar de conta apaga o texto e a resposta', () => {
    textDrafts.update('channel:a', 'oi')
    replyDrafts.update('channel:a', { id: 'm1' } as never)
    useAuthStore.setState({ user: { id: 'outra' } as never })
    expect(textDrafts.get('channel:a')).toBe('')
    expect(replyDrafts.get('channel:a')).toBeNull()
  })
})
