import { renderHook, waitFor } from '@testing-library/react-native'
import { getServerDetail } from '../../servers/api/members'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useConversationsStore } from '../store/conversationsStore'
import { useMentionDirectory } from './useMentionDirectory'

jest.mock('../../servers/api/members', () => ({ getServerDetail: jest.fn() }))

beforeEach(() => {
  jest.clearAllMocks()
  useServerMembersStore.getState().reset()
  useServerRolesStore.getState().reset()
})

describe('useMentionDirectory', () => {
  it('canal: busca os membros do servidor e usa o apelido no chip', async () => {
    jest.mocked(getServerDetail).mockResolvedValue({ server: {} as never, members: [{ user_id: 'a', username: 'ana', display_name: 'Ana', nickname: 'Aninha' }] })
    const { result } = await renderHook(() => useMentionDirectory('s1', undefined))
    await waitFor(() => expect(result.current.labels).toEqual({ ana: 'Aninha' }))
  })

  it('DM: os participantes da conversa, sem buscar servidor', async () => {
    useConversationsStore.setState({ conversations: [{ id: 'd1', type: 'dm', name: '', members: [{ id: 'b', username: 'bia', display_name: 'Bia' }] }] as never })
    const { result } = await renderHook(() => useMentionDirectory(undefined, 'd1'))
    expect(result.current.labels).toEqual({ bia: 'Bia' })
    expect(getServerDetail).not.toHaveBeenCalled()
  })
})
