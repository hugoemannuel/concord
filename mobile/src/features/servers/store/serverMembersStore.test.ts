import { getServerDetail } from '../api/members'
import { useServerMembersStore } from './serverMembersStore'

jest.mock('../api/members', () => ({ getServerDetail: jest.fn() }))

beforeEach(() => useServerMembersStore.getState().reset())

describe('serverMembersStore', () => {
  it('guarda os membros do servidor', async () => {
    jest.mocked(getServerDetail).mockResolvedValue({ server: {} as never, members: [{ user_id: 'a', username: 'ana' }] })
    await useServerMembersStore.getState().load('s1')
    expect(useServerMembersStore.getState().byServer.s1).toEqual([{ user_id: 'a', username: 'ana' }])
  })

  it('falha na rede: não quebra e fica sem os membros', async () => {
    jest.mocked(getServerDetail).mockRejectedValue(new Error('rede'))
    await useServerMembersStore.getState().load('s1')
    expect(useServerMembersStore.getState().byServer.s1).toBeUndefined()
  })
})
