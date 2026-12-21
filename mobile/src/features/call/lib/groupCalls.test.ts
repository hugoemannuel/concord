import {
  applyGroupCall,
  groupCallsFrom,
  groupCallSubtitle,
  missingFromCall,
  peopleCount,
  ringsForMe,
  type GroupCallPayload
} from './groupCalls'

const payload = (over: Partial<GroupCallPayload> = {}): GroupCallPayload => ({
  conversation_id: 'g1',
  call_id: 'c1',
  participants: ['ana'],
  ringing: ['bia'],
  ...over
})

describe('applyGroupCall', () => {
  it('guarda o último estado de cada grupo', () => {
    const calls = applyGroupCall(applyGroupCall({}, payload()), payload({ participants: ['ana', 'bia'], ringing: [] }))
    expect(calls).toEqual({
      g1: { callId: 'c1', conversationId: 'g1', participants: ['ana', 'bia'], ringing: [] }
    })
  })

  it('o fim tira só a chamada que acabou', () => {
    const calls = applyGroupCall({}, payload())
    expect(applyGroupCall(calls, payload({ ended: true }))).toEqual({})
    // o fim da anterior chegou depois do começo da nova
    expect(applyGroupCall(calls, payload({ call_id: 'velha', ended: true }))).toBe(calls)
  })
})

describe('ringsForMe', () => {
  const calls = groupCallsFrom([payload()])
  it('só enquanto estou entre os chamados daquela chamada', () => {
    expect(ringsForMe(calls, 'c1', 'bia')).toBe(true)
    expect(ringsForMe(calls, 'c1', 'caio')).toBe(false)
    expect(ringsForMe(calls, 'outra', 'bia')).toBe(false)
    expect(ringsForMe({}, 'c1', 'bia')).toBe(false)
  })
})

describe('missingFromCall', () => {
  const members = [{ id: 'me' }, { id: 'ana' }, { id: 'bia' }]
  it('quem é do grupo e não está na chamada, sem mim', () => {
    expect(missingFromCall(members, groupCallsFrom([payload()]).g1, 'me')).toEqual([{ id: 'bia' }])
    expect(missingFromCall(members, undefined, 'me')).toEqual([{ id: 'ana' }, { id: 'bia' }])
  })
})

it('peopleCount', () => {
  expect(peopleCount(1)).toBe('1 pessoa')
  expect(peopleCount(3)).toBe('3 pessoas')
})

it('groupCallSubtitle: só com chamada em andamento', () => {
  expect(groupCallSubtitle(undefined)).toBeNull()
  expect(groupCallSubtitle(groupCallsFrom([payload()]).g1)).toBe('Em chamada · 1 pessoa')
})
