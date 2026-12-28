import type { CallStateResponse } from '../../call/api/calls'
import type { Friend } from '../api/friends'
import { inCallCount, joinFriendCallLabel, voiceCardLine } from './activeVoiceCopy'
import { friendsInVoice } from './friendsInVoice'

const u = (id: string): Friend => ({ id, username: id, display_name: id })
const [a, b, c] = [u('a'), u('b'), u('c')]
const call = (server_id: string | null, channel_id: string | null, ids: string[]) =>
  ({ call: { server_id, channel_id }, participants: ids.map((id) => ({ user_id: id, display_name: id.toUpperCase() })) }) as unknown as CallStateResponse

describe('friendsInVoice', () => {
  it('devolve servidor, canal e quem está na call (não só amigos)', () => {
    expect(friendsInVoice([a, b], { ch1: call('s1', 'ch1', ['a', 'x']) })).toEqual([
      { friend: a, serverId: 's1', channelId: 'ch1', people: [{ id: 'a', name: 'A', avatarUrl: null }, { id: 'x', name: 'X', avatarUrl: null }] }
    ])
  })

  it('dois amigos no mesmo canal viram dois itens; em dois canais, um só', () => {
    expect(friendsInVoice([a, c], { ch1: call('s1', 'ch1', ['a', 'c']) }).map((i) => i.friend.id)).toEqual(['a', 'c'])
    expect(friendsInVoice([a], { ch1: call('s1', 'ch1', ['a']), ch2: call('s2', 'ch2', ['a']) })).toHaveLength(1)
  })

  it('ignora chamada sem servidor ou canal', () => {
    expect(friendsInVoice([a], { x: call(null, 'ch1', ['a']) })).toEqual([])
    expect(friendsInVoice([a], { y: call('s1', null, ['a']) })).toEqual([])
  })
})

describe('textos do cartão', () => {
  it('servidor, canal e quantos estão na call; sem nome ainda, os padrões', () => {
    expect(voiceCardLine('Os Brabos', 'Geral')).toBe('Os Brabos · Geral')
    expect(voiceCardLine(undefined, null)).toBe('Servidor · Canal de voz')
    expect(inCallCount(4)).toBe('4 na call')
    expect(joinFriendCallLabel('Ana', null)).toBe('Entrar na call de Ana em Canal de voz')
  })
})
