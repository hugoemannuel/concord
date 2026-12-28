import type { NotifySettings } from '../../notifications/lib/notificationMute'
import { hidesChannel } from './hideMutedChannels'

const muted: NotifySettings = { muted: true, muted_until: null, level: 'all', suppress_everyone: false }
const input = (extra = {}) => ({ settings: { c: muted }, unread: {}, mentions: {}, topics: {}, now: 1000, ...extra })

describe('hidesChannel', () => {
  it('silenciado e sem nada novo some', () => {
    expect(hidesChannel('c', input())).toBe(true)
  })
  it('sem silenciar fica', () => {
    expect(hidesChannel('outro', input())).toBe(false)
  })
  it('com não lida nele ou num tópico dele, fica', () => {
    expect(hidesChannel('c', input({ unread: { c: 1 } }))).toBe(false)
    const topics = { t: { id: 't', parent_id: 'c' } }
    expect(hidesChannel('c', input({ topics, unread: { t: 1 } }))).toBe(false)
    expect(hidesChannel('c', input({ topics }))).toBe(true)
  })
  it('com menção a mim, fica: no silenciado ela continua aparecendo', () => {
    expect(hidesChannel('c', input({ mentions: { c: 1 } }))).toBe(false)
  })
  it('silêncio vencido não conta', () => {
    const expired = { ...muted, muted_until: new Date(500).toISOString() }
    expect(hidesChannel('c', input({ settings: { c: expired } }))).toBe(false)
  })
})
