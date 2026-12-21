import { describe, expect, it } from 'vitest'
import { withoutPerson, withScreen, withVoice } from './callRoster'

const ana = { id: 'ana', username: 'ana', display_name: 'Ana' }
const bia = { id: 'bia', username: 'bia', display_name: 'Bia' }

describe('withoutPerson', () => {
  it('tira da lista, das telas e de quem assiste', () => {
    const s = {
      participants: [ana, bia],
      screenSharers: ['ana', 'bia'],
      screenWatchers: { ana: [bia], bia: [ana] }
    }
    expect(withoutPerson(s, 'ana')).toEqual({
      participants: [bia],
      screenSharers: ['bia'],
      screenWatchers: { bia: [] }
    })
  })
})

describe('withScreen', () => {
  const s = {
    participants: [ana],
    screenSharers: ['ana'],
    screenWatchers: { ana: [bia] },
    focusedScreenUserId: 'ana'
  }
  it('abriu: entra em quem transmite uma vez só, sem roubar o foco', () => {
    const next = withScreen(s, { call_id: 'c', user: bia, active: true })
    expect(next).toEqual({ ...s, participants: [ana, bia], screenSharers: ['ana', 'bia'] })
    expect(withScreen(next, { call_id: 'c', user: bia, active: true }).screenSharers).toEqual(['ana', 'bia'])
  })
  it('encerrou: perde o foco e quem assistia', () => {
    expect(withScreen(s, { call_id: 'c', user: ana, active: false })).toEqual({
      participants: [ana],
      screenSharers: [],
      screenWatchers: {},
      focusedScreenUserId: null
    })
    expect(withScreen(s, { call_id: 'c', user: bia, active: false }).focusedScreenUserId).toBe('ana')
  })
})

describe('withVoice', () => {
  const state = {
    callId: 'c1',
    serverCalls: {
      canal: { call: { id: 'c2' }, participants: [{ user_id: 'ana' }, { user_id: 'bia' }] }
    } as never,
    voiceStates: {}
  }
  it('na minha chamada muda o estado de quem falou', () => {
    const next = withVoice(state, { call_id: 'c1', user_id: 'ana', muted: true, deafened: false })
    expect(next.voiceStates).toEqual({
      ana: { muted: true, deafened: false, serverMuted: false, serverDeafened: false }
    })
    expect(next.serverCalls).toEqual(state.serverCalls)
  })
  it('na de outro canal muda só a lista do servidor', () => {
    const next = withVoice(state, {
      call_id: 'c2',
      user_id: 'ana',
      muted: false,
      deafened: true,
      server_muted: true
    })
    expect(next.voiceStates).toBe(state.voiceStates)
    expect(next.serverCalls.canal.participants).toEqual([
      { user_id: 'ana', muted: false, deafened: true, server_muted: true, server_deafened: false },
      { user_id: 'bia' }
    ])
  })
})
