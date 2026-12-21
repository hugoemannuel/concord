import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServerRolesStore } from '../store/serverRolesStore'
import { useMemberLooks } from './useMemberLooks'

let wsHandler: ((e: WsEvent) => void) | null = null
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn((l: (e: WsEvent) => void) => ((wsHandler = l), () => {})) }))

const mod = { id: 'mod', name: 'Mods', position: 1, permissions: 0, is_default: false, color: 0xff0000 }

beforeEach(() => {
  useServerRolesStore.setState({ byServer: { s1: [mod] } })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'ana', role_ids: [] }] } })
})

describe('useMemberLooks', () => {
  it('ganhar um cargo muda a cor na hora; aviso de outro servidor não mexe', async () => {
    const { result } = await renderHook(() => useMemberLooks('s1'))
    expect(result.current.get('ana')?.color).toBeUndefined()
    await act(async () => wsHandler?.({ type: 'server:member:roles', payload: { server_id: 's2', user_id: 'ana', role_ids: ['mod'] } }))
    expect(result.current.get('ana')?.color).toBeUndefined()
    await act(async () => wsHandler?.({ type: 'server:member:roles', payload: { server_id: 's1', user_id: 'ana', role_ids: ['mod'] } }))
    expect(result.current.get('ana')?.color).toBe('#ff0000')
  })

  it('DM e grupo: vazio', async () => {
    const { result } = await renderHook(() => useMemberLooks(undefined))
    expect(result.current.size).toBe(0)
  })
})
