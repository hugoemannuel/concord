import { act, renderHook, waitFor } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { listServerRoles } from '../../servers/api/roles'
import { Perm } from '../../servers/lib/permissions'
import { useMyRolesStore } from '../../servers/store/myRolesStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import { topicFixture } from '../../topics/lib/topicFixture'
import { useTopicsStore } from '../../topics/store/topicsStore'
import { useChatPermissions } from './useChatPermissions'

jest.mock('../../servers/api/roles', () => ({ listServerRoles: jest.fn() }))
let wsHandler: ((e: WsEvent) => void) | null = null
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: jest.fn((l: (e: WsEvent) => void) => ((wsHandler = l), () => {}))
}))
const emitWsEvent = (e: WsEvent): void => wsHandler?.(e)

const everyone = { id: 'e', position: 0, permissions: Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES | Perm.ADD_REACTIONS, is_default: true }
const mod = { id: 'mod', position: 1, permissions: Perm.MANAGE_MESSAGES, is_default: false }
const channel = { id: 'c1', server_id: 's1', name: 'geral', type: 'text' as const, created_by: 'x', created_at: '', updated_at: '', overwrites: [] }

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'ana' } as never })
  useServerRolesStore.getState().reset()
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'dono' }], channelsByServer: { s1: [channel] } })
  useMyRolesStore.setState({ userId: 'ana', byServer: { s1: [] } })
})

describe('useChatPermissions', () => {
  it('DM: as permissões fixas, sem buscar cargos', async () => {
    const { result } = await renderHook(() => useChatPermissions(undefined, undefined))
    expect(result.current).toEqual({ canReact: true, canModerate: false, canPin: false, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: true, canCreateTopic: false })
    expect(listServerRoles).not.toHaveBeenCalled()
  })

  it('canal: carrega os cargos e calcula pelo meu cargo', async () => {
    jest.mocked(listServerRoles).mockResolvedValue([everyone, mod])
    useMyRolesStore.setState({ userId: 'ana', byServer: { s1: ['mod'] } })
    const { result } = await renderHook(() => useChatPermissions('s1', 'c1'))
    await waitFor(() => expect(result.current.canPin).toBe(true))
    expect(result.current.canModerate).toBe(true)
  })

  it('servidor avisa que as permissões mudaram: busca os cargos de novo', async () => {
    jest.mocked(listServerRoles).mockResolvedValue([everyone])
    await renderHook(() => useChatPermissions('s1', 'c1'))
    await waitFor(() => expect(listServerRoles).toHaveBeenCalledTimes(1))
    await act(async () => emitWsEvent({ type: 'server:permissions:invalidate', payload: { server_id: 's1' } }))
    expect(listServerRoles).toHaveBeenCalledTimes(2)
    await act(async () => emitWsEvent({ type: 'server:permissions:invalidate', payload: { server_id: 'outro' } }))
    expect(listServerRoles).toHaveBeenCalledTimes(2)
  })

  it('cor ou ícone de um cargo mudou: busca os cargos de novo', async () => {
    jest.mocked(listServerRoles).mockResolvedValue([everyone])
    await renderHook(() => useChatPermissions('s1', 'c1'))
    await waitFor(() => expect(listServerRoles).toHaveBeenCalledTimes(1))
    await act(async () => emitWsEvent({ type: 'role:update', payload: { server_id: 's1' } }))
    expect(listServerRoles).toHaveBeenCalledTimes(2)
  })

  it('tópico: valem as permissões do canal pai, e fechado pela moderação ninguém comum reage', async () => {
    jest.mocked(listServerRoles).mockResolvedValue([everyone, mod])
    useTopicsStore.getState().put(topicFixture({ locked: true }))
    const { result } = await renderHook(() => useChatPermissions('s1', 't1'))
    await waitFor(() => expect(result.current.canReact).toBe(false))
    expect(result.current.canCreateTopic).toBe(false)
    await act(async () => useMyRolesStore.setState({ userId: 'ana', byServer: { s1: ['mod'] } }))
    expect(result.current).toMatchObject({ canReact: true, canModerate: true, canPin: true })
    useTopicsStore.getState().reset()
  })
})
