import type { ConversationSummary } from '../../chat/api/conversations'
import type { RailDm } from '../../chat/lib/unreadCounts'
import { callRailItem, railItems, railLabel, type PrivateCall } from './railDms'

const at = '2026-11-01'
const ana = { id: 'u2', username: 'ana', display_name: 'Ana', avatar_url: 'a.png' }
const dm: ConversationSummary = { id: 'd', type: 'dm', name: '', other_user: ana, members: [], unread_count: 0, created_at: at, updated_at: at }
const group: ConversationSummary = { id: 'g', type: 'group', name: 'Turma', icon_url: 'g.png', members: [], unread_count: 2, created_at: at, updated_at: at }
const call = (over: Partial<PrivateCall> = {}): PrivateCall => ({ conversationId: 'd', type: 'dm', name: 'Ana', personAvatar: null, ...over })
const unread = (id: string): RailDm => ({ id, title: id, type: 'dm', avatarUrl: null, unread: 1 })

describe('callRailItem', () => {
  it('DM: a foto de quem está do outro lado; grupo: o ícone dele, com as não lidas', () => {
    expect(callRailItem(call(), [dm, group], 'eu')).toEqual({ id: 'd', title: 'Ana', type: 'dm', avatarUrl: 'a.png', unread: 0, inCall: true })
    expect(callRailItem(call({ conversationId: 'g', type: 'group' }), [dm, group], 'eu')).toEqual({ id: 'g', title: 'Turma', type: 'group', avatarUrl: 'g.png', unread: 2, inCall: true })
  })

  it('conversa fora da lista: o que a chamada já sabe (nome e foto)', () => {
    expect(callRailItem(call({ conversationId: null, personAvatar: 'p.png' }), [], 'eu')).toEqual({ id: 'chamada', title: 'Ana', type: 'dm', avatarUrl: 'p.png', unread: 0, inCall: true })
  })

  it('fora de chamada privada: nada', () => {
    expect(callRailItem(null, [dm], 'eu')).toBeNull()
  })
})

describe('railItems', () => {
  it('a chamada vem primeiro, e a mesma conversa não se repete', () => {
    const inCall = { ...unread('b'), inCall: true }
    expect(railItems([unread('a'), unread('b')], inCall)).toEqual([inCall, unread('a')])
  })

  it('sem chamada: só as não lidas', () => {
    expect(railItems([unread('a')], null)).toEqual([unread('a')])
  })
})

describe('railLabel', () => {
  it('diz que está em chamada e quantas não lidas há', () => {
    const item = { ...unread('a'), title: 'Ana' }
    expect(railLabel(item)).toBe('Ana, 1 mensagem não lida')
    expect(railLabel({ ...item, unread: 0, inCall: true })).toBe('Ana, em chamada')
    expect(railLabel({ ...item, unread: 2, inCall: true })).toBe('Ana, em chamada, 2 mensagens não lidas')
  })
})
