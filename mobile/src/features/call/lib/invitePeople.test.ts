import { chunk, matchPeople, notInCall, serverInvitees, toggleAll, toggleOne } from './invitePeople'
import { sendInBatches } from './sendInvites'

const person = (id: string, name = id) => ({ id, username: id, display_name: name })

describe('invitePeople', () => {
  it('membros: sem eu, sem amigos, sem bots; apelido ganha', () => {
    const members = [
      { user_id: 'me', username: 'me' },
      { user_id: 'f1', username: 'f1' },
      { user_id: 'b', username: 'bot', is_bot: true },
      { user_id: 'm1', username: 'bia', display_name: 'Bia', nickname: 'Bibi' }
    ]
    expect(serverInvitees(members, ['f1'], 'me')).toEqual([{ id: 'm1', username: 'bia', display_name: 'Bibi', avatar_url: undefined }])
  })
  it('busca, fora da call e seleção', () => {
    const people = [person('ana', 'Ana'), person('bia', 'Bia')]
    expect(matchPeople(people, 'an')).toEqual([people[0]])
    expect(notInCall(people, new Set(['bia']))).toEqual([people[0]])
    expect(toggleAll(['ana'], ['ana', 'bia'])).toEqual(['ana', 'bia'])
    expect(toggleAll(['ana', 'bia'], ['ana', 'bia'])).toEqual([])
    expect(toggleOne(['ana'], 'ana')).toEqual([])
    expect(chunk([1, 2, 3], 2)).toEqual([[1, 2], [3]])
  })
})

describe('sendInBatches', () => {
  const ids = Array.from({ length: 25 }, (_, i) => `u${i}`)
  it('lotes de 20; lote que falha vira failed', async () => {
    const send = jest.fn().mockResolvedValueOnce(ids.slice(0, 20).map((user_id) => ({ user_id, status: 'sent' }))).mockRejectedValueOnce(new Error('x'))
    const out = await sendInBatches(ids, send)
    expect(send).toHaveBeenCalledTimes(2)
    expect(out.results.filter((r) => r.status === 'failed')).toHaveLength(5)
    expect(out.summary).toBe('20 de 25 convites enviados. Veja abaixo quem não pôde ser convidado.')
  })
  it('todos e nenhum', async () => {
    expect((await sendInBatches(['a'], async () => [{ user_id: 'a', status: 'sent' }])).summary).toBe('Convite enviado.')
    expect((await sendInBatches(['a'], async () => [{ user_id: 'a', status: 'busy' }])).summary).toBe('Nenhum convite foi enviado.')
  })
})
