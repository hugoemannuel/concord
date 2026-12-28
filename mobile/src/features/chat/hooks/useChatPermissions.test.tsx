import { act, renderHook, waitFor } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { listServerRoles } from '../../servers/api/roles'
import { Perm } from '../../servers/lib/permissions'
import { useMyRolesStore } from '../../servers/store/myRolesStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { SALINHA_BOT_USER_ID } from '../../music/lib/bots'
import { topicFixture } from '../../topics/lib/topicFixture'
import { useTopicsStore } from '../../topics/store/topicsStore'
import { useConversationsStore } from '../store/conversationsStore'
import { useChatPermissions } from './useChatPermissions'

jest.mock('../../servers/api/roles', () => ({ listServerRoles: jest.fn() }))
let wsHandler: ((e: WsEvent) => void) | null = null
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: jest.fn((l: (e: WsEvent) => void) => ((wsHandler = l), () => {}))
}))
const emitWsEvent = (e: WsEvent): void => wsHandler?.(e)

const inChannel = (id: string) => () => useChatPermissions({ kind: 'channel', id }, 's1')
const inDm = () => useChatPermissions({ kind: 'conversation', id: 'd1' }, undefined)
const dmWith = (id: string) =>
  useConversationsStore.setState({ conversations: [{ id: 'd1', type: 'dm', name: '', members: [], other_user: { id, username: 'x', display_name: 'X' }, unread_count: 0, created_at: '', updated_at: '' }] })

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
    const { result } = await renderHook(inDm)
    expect(result.current.permissions).toEqual({ canReact: true, canModerate: false, canPin: false, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: true, canCreateTopic: false })
    expect(listServerRoles).not.toHaveBeenCalled()
  })

  it('canal: carrega os cargos e calcula pelo meu cargo', async () => {
    jest.mocked(listServerRoles).mockResolvedValue([everyone, mod])
    useMyRolesStore.setState({ userId: 'ana', byServer: { s1: ['mod'] } })
    const { result } = await renderHook(inChannel('c1'))
    await waitFor(() => expect(result.current.permissions.canPin).toBe(true))
    expect(result.current.permissions.canModerate).toBe(true)
  })

  it('servidor avisa que as permissões mudaram: busca os cargos de novo', async () => {
    jest.mocked(listServerRoles).mockResolvedValue([everyone])
    await renderHook(inChannel('c1'))
    await waitFor(() => expect(listServerRoles).toHaveBeenCalledTimes(1))
    await act(async () => emitWsEvent({ type: 'server:permissions:invalidate', payload: { server_id: 's1' } }))
    expect(listServerRoles).toHaveBeenCalledTimes(2)
    await act(async () => emitWsEvent({ type: 'server:permissions:invalidate', payload: { server_id: 'outro' } }))
    expect(listServerRoles).toHaveBeenCalledTimes(2)
  })

  it('cor ou ícone de um cargo mudou: busca os cargos de novo', async () => {
    jest.mocked(listServerRoles).mockResolvedValue([everyone])
    await renderHook(inChannel('c1'))
    await waitFor(() => expect(listServerRoles).toHaveBeenCalledTimes(1))
    await act(async () => emitWsEvent({ type: 'role:update', payload: { server_id: 's1' } }))
    expect(listServerRoles).toHaveBeenCalledTimes(2)
  })

  it('tópico: valem as permissões do canal pai, e fechado pela moderação ninguém comum reage', async () => {
    jest.mocked(listServerRoles).mockResolvedValue([everyone, mod])
    useTopicsStore.getState().put(topicFixture({ locked: true }))
    const { result } = await renderHook(inChannel('t1'))
    await waitFor(() => expect(result.current.permissions.canReact).toBe(false))
    expect(result.current.permissions.canCreateTopic).toBe(false)
    await act(async () => useMyRolesStore.setState({ userId: 'ana', byServer: { s1: ['mod'] } }))
    expect(result.current.permissions).toMatchObject({ canReact: true, canModerate: true, canPin: true })
    useTopicsStore.getState().reset()
  })

  it('canal: sem Enviar mensagens, o aviso vai no lugar do campo; o modo lento é o do canal', async () => {
    jest.mocked(listServerRoles).mockResolvedValue([{ ...everyone, permissions: Perm.VIEW_CHANNEL }])
    useServersStore.setState({ channelsByServer: { s1: [{ ...channel, slowmode_seconds: 30 }] } })
    const { result } = await renderHook(inChannel('c1'))
    await waitFor(() => expect(result.current.access.disabledReason).toBe('Você não tem permissão para enviar mensagens neste canal.'))
    expect(result.current.access).toMatchObject({ canAttach: false, slowmode: { seconds: 30, exempt: false } })
  })

  it('DM: bloquear a pessoa troca o campo pelo aviso na hora; com o nosso bot, só leitura', async () => {
    useFriendsStore.setState({ status: 'ready', blocked: [] })
    dmWith('bia')
    const { result } = await renderHook(inDm)
    expect(result.current.access.disabledReason).toBeNull()
    await act(async () => useFriendsStore.setState({ blocked: [{ id: 'bia', username: 'bia', display_name: 'Bia' }] }))
    expect(result.current.access.disabledReason).toBe('Você bloqueou esta pessoa. Desbloqueie para mandar mensagens.')
    await act(async () => dmWith(SALINHA_BOT_USER_ID))
    expect(result.current.access.disabledReason).toBe('O Salinha Bot só manda avisos; não dá para responder.')
  })
})
