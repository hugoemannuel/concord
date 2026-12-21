import { topicFixture } from '../../topics/lib/topicFixture'
import { useTopicsStore } from '../../topics/store/topicsStore'
import type { Message } from '../../chat/api/messages'
import { useNotifySettingsStore } from '../store/notifySettingsStore'
import { channelDecision } from './channelDecision'

const me = { id: 'eu', username: 'eu' }
const msg = (content: string): Message => ({ id: 'm', author_id: 'ana', channel_id: 'c1', content, created_at: '' })
const settings = (over = {}) => ({ muted: false, muted_until: null, level: 'all' as const, suppress_everyone: false, ...over })

beforeEach(() => useNotifySettingsStore.getState().reset())

describe('channelDecision', () => {
  it('sem preferência: conta como não lida; só a menção avisa', () => {
    expect(channelDecision(msg('oi'), 's1', me)).toEqual({ notify: false, unread: true, mention: false })
    expect(channelDecision(msg('oi @eu'), 's1', me)).toEqual({ notify: true, unread: true, mention: true })
  })

  it('servidor silenciado: nem aviso nem não lida; a menção ainda vira selo', () => {
    useNotifySettingsStore.setState({ servers: { s1: settings({ muted: true }) } })
    expect(channelDecision(msg('oi @eu'), 's1', me)).toEqual({ notify: false, unread: false, mention: true })
  })

  it('canal em "Nada": nada', () => {
    useNotifySettingsStore.setState({ channels: { c1: settings({ level: 'nothing' }) } })
    expect(channelDecision(msg('oi @eu'), 's1', me)).toEqual({ notify: false, unread: false, mention: false })
  })

  describe('tópico', () => {
    const inTopic = (content: string): Message => ({ ...msg(content), channel_id: 't1' })
    beforeEach(() => {
      useTopicsStore.getState().reset()
      useTopicsStore.getState().put(topicFixture({ joined: true }))
    })

    it('quem participa é avisado de toda mensagem', () => {
      expect(channelDecision(inTopic('oi'), 's1', me)).toEqual({ notify: true, unread: true, mention: false })
    })

    it('o canal pai silenciado silencia o tópico', () => {
      useNotifySettingsStore.setState({ channels: { c1: settings({ muted: true }) } })
      expect(channelDecision(inTopic('oi'), 's1', me)).toEqual({ notify: false, unread: false, mention: false })
    })

    it('o nível do tópico vale mais que o do canal pai', () => {
      useNotifySettingsStore.setState({ channels: { c1: settings({ level: 'nothing' }), t1: settings({ level: 'mentions' }) } })
      expect(channelDecision(inTopic('oi @eu'), 's1', me).notify).toBe(true)
      expect(channelDecision(inTopic('oi'), 's1', me).notify).toBe(false)
    })
  })
})
