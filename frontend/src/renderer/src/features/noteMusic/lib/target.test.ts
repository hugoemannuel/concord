import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  const calls: unknown[][] = []
  const call =
    (name: string, answer: unknown) =>
    async (...args: unknown[]): Promise<unknown> => {
      calls.push([name, ...args])
      return answer
    }
  const view = { server_id: 's1', user_id: 'eu', has_profile: true, profile: { status_text: 'oi' } }
  return { calls, call, view, commitMe: vi.fn(), apply: vi.fn() }
})
vi.mock('../api/noteMusic', () => ({
  uploadNoteMusic: h.call('envia', 'conta-com-musica'),
  deleteNoteMusic: h.call('tira', 'conta-sem-musica'),
  uploadServerNoteMusic: h.call('envia-servidor', h.view),
  deleteServerNoteMusic: h.call('tira-servidor', { ...h.view, has_profile: false })
}))
vi.mock('../../profile/api/users', () => ({ setStatusText: h.call('texto', 'conta-com-texto') }))
vi.mock('../../memberProfiles/api/memberProfiles', () => ({ patchMemberProfile: h.call('texto-servidor', h.view) }))
vi.mock('../../auth/store/accountActions', () => ({ commitMe: h.commitMe }))
vi.mock('../../memberProfiles/store/memberProfileStore', () => ({
  useMemberProfileStore: { getState: () => ({ apply: h.apply }) }
}))

import { noteMusicTarget, serverNoteMusic } from './target'

const clip = { data: new Uint8Array(1), type: 'audio/webm' as const, durationMs: 9_000 }

beforeEach(() => {
  h.calls.length = 0
  h.commitMe.mockClear()
  h.apply.mockClear()
})

describe('nota global', () => {
  it('manda a música e, só se mudou, o texto antes', async () => {
    const target = noteMusicTarget({ kind: 'global' }, 'rascunho', 'salvo')
    expect(target.text).toBe('rascunho')
    await target.save(clip, 'Uma', 'salvo')
    expect(h.calls).toEqual([['envia', clip, 'Uma']])
    await target.save(clip, 'Uma', 'novo')
    expect(h.calls.slice(1)).toEqual([
      ['texto', 'novo'],
      ['envia', clip, 'Uma']
    ])
    expect(h.commitMe).toHaveBeenLastCalledWith('conta-com-musica')
  })

  it('tirar deixa o texto', async () => {
    await noteMusicTarget({ kind: 'global' }, '', '').remove()
    expect(h.calls).toEqual([['tira']])
    expect(h.commitMe).toHaveBeenCalledWith('conta-sem-musica')
  })
})

describe('nota de um servidor', () => {
  it('herdando a global, a nota de lá nasce com o texto que aparecia', async () => {
    await noteMusicTarget({ kind: 'server', serverId: 's1', hasOverride: false }, 'oi', 'oi').save(clip, 'Uma', 'oi')
    expect(h.calls).toEqual([
      ['texto-servidor', 's1', { status_text: 'oi' }],
      ['envia-servidor', 's1', clip, 'Uma']
    ])
    expect(h.apply).toHaveBeenLastCalledWith('s1', 'eu', h.view.profile)
  })

  it('com nota própria e o mesmo texto, só a música', async () => {
    const commit = vi.fn()
    const target = serverNoteMusic('oi', { serverId: 's1', savedText: 'oi', hasOverride: true }, commit)
    await target.save(clip, 'Uma', 'oi')
    expect(h.calls).toEqual([['envia-servidor', 's1', clip, 'Uma']])
    expect(commit).toHaveBeenCalledWith(h.view)
    expect(h.apply).not.toHaveBeenCalled()
  })

  it('tirar', async () => {
    await noteMusicTarget({ kind: 'server', serverId: 's1', hasOverride: true }, '', '').remove()
    expect(h.calls).toEqual([['tira-servidor', 's1']])
    expect(h.apply).toHaveBeenCalledWith('s1', 'eu', null)
  })
})
