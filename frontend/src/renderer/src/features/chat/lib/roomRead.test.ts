import { describe, expect, it } from 'vitest'
import { withRoomRead, type RoomReadState } from './roomRead'

const state: RoomReadState = {
  channelsByServer: { s1: ['c1', 'c2'], s2: ['c3'] },
  unreadByRoom: { 'channel:c1': 2, 'conversation:d1': 1 },
  mentionsByRoom: { 'channel:c1': 1 },
  unreadByServer: { s1: 2, s2: 5 },
  mentionsByServer: { s1: 1 }
}

describe('withRoomRead', () => {
  it('canal: zera a sala e o servidor dele', () => {
    const next = withRoomRead(state, 'channel:c1')
    expect(next.unreadByRoom).toEqual({ 'channel:c1': 0, 'conversation:d1': 1 })
    expect(next.mentionsByRoom['channel:c1']).toBe(0)
    expect(next.unreadByServer).toEqual({ s1: 0, s2: 5 })
    expect(next.mentionsByServer).toEqual({ s1: 0 })
  })

  it('tópico: zera a sala dele e o servidor do canal pai', () => {
    const next = withRoomRead(state, 'channel:t1', (id) => (id === 't1' ? 'c3' : id))
    expect(next.unreadByRoom['channel:t1']).toBe(0)
    expect(next.unreadByServer.s2).toBe(0)
  })

  it('DM ou canal desconhecido: só a sala', () => {
    expect(withRoomRead(state, 'conversation:d1').unreadByServer).toBe(state.unreadByServer)
    expect(withRoomRead(state, 'channel:zz').unreadByServer).toBe(state.unreadByServer)
  })
})
