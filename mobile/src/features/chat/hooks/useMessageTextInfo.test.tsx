import { renderHook } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useMyRolesStore } from '../../servers/store/myRolesStore'
import type { Message } from '../api/messages'
import { useMessageTextInfo } from './useMessageTextInfo'

const dir = { people: [], labels: { ana: 'Ana' }, roles: [], roleColors: {} }
const msg = (extra: Partial<Message>): Message => ({ id: 'm', author_id: 'bia', content: '', created_at: '', ...extra })

beforeEach(() => {
  useAuthStore.setState({ user: { id: 'eu', username: 'hugo' } as never })
  useMyRolesStore.setState({ userId: 'eu', byServer: { s1: ['mods'] } })
})

describe('useMessageTextInfo', () => {
  it('me menciona: @meu nick, @all liberado, meu cargo ou resposta a mim', async () => {
    const { result } = await renderHook(() => useMessageTextInfo(dir, 's1'))
    const { mentionsMe } = result.current
    expect(mentionsMe(msg({ content: 'oi @hugo' }))).toBe(true)
    expect(mentionsMe(msg({ content: 'oi', mention_everyone: 'all' }))).toBe(true)
    expect(mentionsMe(msg({ content: '@mods', mention_roles: [{ id: 'mods', handle: 'mods' }] }))).toBe(true)
    expect(mentionsMe(msg({ content: 'sim', reply_to: { id: 'x', author_id: 'eu' } as never }))).toBe(true)
    expect(mentionsMe(msg({ content: 'oi @ana' }))).toBe(false)
    expect(mentionsMe(msg({ author_id: 'eu', content: '@hugo' }))).toBe(false)
    expect(result.current.labels).toEqual({ ana: 'Ana' })
  })
})
