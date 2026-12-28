import { act, renderHook, waitFor } from '@testing-library/react-native'
import { getServerDetail } from '../../servers/api/members'
import { listServerRoles } from '../../servers/api/roles'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useCallNameInk, useLoadCallRoles } from './useCallNameInk'

jest.mock('expo-secure-store')
jest.mock('../../servers/api/members', () => ({ getServerDetail: jest.fn() }))
jest.mock('../../servers/api/roles', () => ({ listServerRoles: jest.fn() }))

const roles = [
  { id: 'r1', name: 'Membro', position: 1, is_default: false, color: 0x3498db },
  { id: 'r2', name: 'Chefe', position: 2, is_default: false, color: 0xff8800 },
  { id: 'todos', name: 'Todos', position: 0, is_default: true, color: 0xff0000 }
]
const members = [
  { user_id: 'ana', role_ids: ['r1', 'r2'] },
  { user_id: 'bia', role_ids: [] }
]
const inCall = (over: object) => useCallSessionStore.getState().begin({ callId: 'c1', phase: 'active', kind: 'channel', serverId: 's1', ...over })

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(listServerRoles).mockResolvedValue(roles as never)
  jest.mocked(getServerDetail).mockResolvedValue({ members } as never)
  useCallSessionStore.getState().reset()
  useServerRolesStore.getState().reset()
  useServerMembersStore.getState().reset()
})

describe('cor do cargo no nome do bloco da chamada', () => {
  it('é a do cargo mais alto com cor no servidor da chamada; quem não tem cargo fica sem', async () => {
    inCall({})
    await renderHook(() => useLoadCallRoles())
    const ana = await renderHook(() => useCallNameInk('ana'))
    const bia = await renderHook(() => useCallNameInk('bia'))
    await waitFor(() => expect(ana.result.current).toEqual(['#ff8800']))
    expect(bia.result.current).toEqual([])
  })

  it('ganhou ou perdeu o cargo: muda na hora', async () => {
    inCall({})
    useServerRolesStore.setState({ byServer: { s1: roles as never } })
    useServerMembersStore.setState({ byServer: { s1: members as never } })
    const { result } = await renderHook(() => useCallNameInk('bia'))
    expect(result.current).toEqual([])
    await act(() => useServerMembersStore.getState().patchMember('s1', 'bia', { role_ids: ['r2'] }))
    expect(result.current).toEqual(['#ff8800'])
  })

  it('na DM e no grupo não há cargo, e nada é buscado', async () => {
    inCall({ kind: 'group', serverId: null })
    await renderHook(() => useLoadCallRoles())
    const { result } = await renderHook(() => useCallNameInk('ana'))
    expect(result.current).toEqual([])
    expect(listServerRoles).not.toHaveBeenCalled()
    expect(getServerDetail).not.toHaveBeenCalled()
  })

  it('o que o app já tem não é buscado de novo', async () => {
    inCall({})
    useServerRolesStore.setState({ byServer: { s1: roles as never } })
    useServerMembersStore.setState({ byServer: { s1: members as never } })
    await renderHook(() => useLoadCallRoles())
    expect(listServerRoles).not.toHaveBeenCalled()
    expect(getServerDetail).not.toHaveBeenCalled()
  })
})
