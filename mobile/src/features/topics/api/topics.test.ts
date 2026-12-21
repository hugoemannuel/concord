import { request } from '../../../shared/api/client'
import { createTopic, deleteTopic, editTopic, followTopic, getTopic, leaveTopic, listServerTopics, listTopics } from './topics'

jest.mock('../../../shared/api/client', () => ({ request: jest.fn().mockResolvedValue({ topics: [{ id: 't1' }] }) }))

beforeEach(() => jest.clearAllMocks())

describe('api de tópicos', () => {
  it('lista por situação, com o cursor da próxima página', async () => {
    await listTopics('c1', 'active')
    expect(request).toHaveBeenLastCalledWith('/channels/c1/topics?status=active')
    await listTopics('c1', 'archived', 'a+b')
    expect(request).toHaveBeenLastCalledWith('/channels/c1/topics?status=archived&cursor=a%2Bb')
  })

  it('os ativos do servidor vêm como lista', async () => {
    await expect(listServerTopics('s1')).resolves.toEqual([{ id: 't1' }])
    expect(request).toHaveBeenLastCalledWith('/servers/s1/topics')
  })

  it('criar, editar, seguir, sair, ler e apagar', async () => {
    await createTopic('c1', { name: 'Raid', source_message_id: 'm1' })
    expect(request).toHaveBeenLastCalledWith('/channels/c1/topics', { method: 'POST', body: '{"name":"Raid","source_message_id":"m1"}' })
    await editTopic('t1', { closed: true })
    expect(request).toHaveBeenLastCalledWith('/topics/t1', { method: 'PATCH', body: '{"closed":true}' })
    await followTopic('t1')
    expect(request).toHaveBeenLastCalledWith('/topics/t1/members/me', { method: 'PUT' })
    await leaveTopic('t1')
    expect(request).toHaveBeenLastCalledWith('/topics/t1/members/me', { method: 'DELETE' })
    await getTopic('t1')
    expect(request).toHaveBeenLastCalledWith('/topics/t1')
    await deleteTopic('t1')
    expect(request).toHaveBeenLastCalledWith('/topics/t1', { method: 'DELETE' })
  })
})
