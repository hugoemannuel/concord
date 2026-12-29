import { rosterFromCalls } from './voiceRoster'

describe('rosterFromCalls', () => {
  it('as pessoas de cada canal, com o mudo e quem está ao vivo', () => {
    const roster = rosterFromCalls({
      v1: {
        call: { id: 'c1', type: 'channel', channel_id: 'v1', initiator_id: 'u1', status: 'active' },
        participants: [
          { user_id: 'u1', username: 'ana', display_name: 'Ana' },
          { user_id: 'u2', display_name: 'Bia', muted: true }
        ],
        screen_sharing: ['u1']
      },
      v2: { call: null, participants: [{ user_id: 'u3', username: 'caio', display_name: 'Caio' }] }
    })
    expect(Object.keys(roster)).toEqual(['v1', 'v2'])
    expect(roster.v1!.map((p) => [p.display_name, p.live])).toEqual([['Ana', true], ['Bia', false]])
    expect(roster.v1![1]!.voice.muted).toBe(true)
    expect(roster.v2![0]!.live).toBe(false)
  })

  it('marca quem entrou como visitante deste servidor; de outro, não', () => {
    const people = [{ user_id: 'u1' }, { user_id: 'u2', guest_of: 's1' }, { user_id: 'u3', guest_of: 's2' }]
    const roster = rosterFromCalls({ v1: { call: { id: 'c1', type: 'channel', server_id: 's1', channel_id: 'v1', initiator_id: 'u1', status: 'active' }, participants: people } })
    expect(roster.v1!.map((p) => p.guest)).toEqual([false, true, false])
  })
})
