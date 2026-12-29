import { act, renderHook } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useVoiceChannelsStore } from '../../call/store/voiceChannelsStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import type { Server } from '../api/servers'
import { useChannelEditorStore } from '../store/channelEditorStore'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServersStore } from '../store/serversStore'
import { useSuspensionLive } from './useSuspensionLive'

const mockLeave = jest.fn().mockResolvedValue(undefined)
jest.mock('../../call/lib/callRuntime', () => ({ callController: { leave: () => mockLeave() } }))

const srv = (id: string, suspended_at: string | null = null): Server => ({ id, name: id, owner_id: 'ana', suspended_at })
const suspend = (id: string) => act(async () => useServersStore.getState().replaceServer({ ...srv(id, '2026-12-28T15:00:00Z'), suspended_reason: 'Spam' }))
const inCall = (over: object) => useCallSessionStore.getState().begin({ callId: 'k1', kind: 'channel', phase: 'active', ...over })

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ status: 'signedIn' } as never)
  useCallSessionStore.getState().reset()
  useChannelEditorStore.getState().close()
  useServersStore.setState({ servers: [srv('s1'), srv('s2')], channelsByServer: { s1: [{ id: 'v1' }], s2: [{ id: 'v2' }] } } as never)
  useServerMembersStore.setState({ byServer: { s1: [], s2: [] } })
  useUnreadStore.setState({ byServer: { s1: 3, s2: 1 }, byChannel: {}, mentionsByServer: {}, mentionsByChannel: {}, serverOf: {} })
})

describe('useSuspensionLive', () => {
  it('suspenso: esquece canais, membros e não lidas dele e fecha o que estava aberto sobre ele', async () => {
    useChannelEditorStore.getState().open({ kind: 'create-channel', serverId: 's1' })
    useVoiceChannelsStore.setState({ channels: { v1: { serverId: 's1' } } } as never)
    const replace = jest.spyOn(useVoiceChannelsStore.getState(), 'replace')
    await renderHook(() => useSuspensionLive())
    await suspend('s1')
    expect(Object.keys(useServersStore.getState().channelsByServer)).toEqual(['s2'])
    expect(Object.keys(useServerMembersStore.getState().byServer)).toEqual(['s2'])
    expect(useUnreadStore.getState().byServer).toEqual({ s2: 1 })
    expect(useChannelEditorStore.getState().dialog).toBeNull()
    expect(replace).toHaveBeenCalledWith('s1', [])
    expect(mockLeave).not.toHaveBeenCalled()
  })

  it.each([
    ['pelo servidor da chamada', { serverId: 's1', channelId: 'v1' }],
    ['pelo canal, sem saber o servidor', { serverId: '', channelId: 'v1' }]
  ])('na voz dele: sai da chamada (%s)', async (_, session) => {
    inCall(session)
    await renderHook(() => useSuspensionLive())
    await suspend('s1')
    expect(mockLeave).toHaveBeenCalledTimes(1)
  })

  it('na voz de outro servidor ou numa chamada privada: continua', async () => {
    inCall({ serverId: 's2', channelId: 'v2' })
    await renderHook(() => useSuspensionLive())
    await suspend('s1')
    await act(async () => inCall({ kind: 'dm', conversationId: 'd1' }))
    await suspend('s2')
    expect(mockLeave).not.toHaveBeenCalled()
  })

  // O app fecha a conexão em segundo plano: a suspensão só aparece na lista relida ao voltar.
  it('suspenso com o app em segundo plano: vale ao reler a lista; reativado, os canais são buscados de novo', async () => {
    await renderHook(() => useSuspensionLive())
    await act(async () => useServersStore.setState({ servers: [srv('s1', '2026-12-28T15:00:00Z'), srv('s2')] }))
    expect(useServersStore.getState().channelsByServer.s1).toBeUndefined()
    // O menu do trilho tentou ler os canais enquanto estava suspenso.
    await act(async () => useServersStore.setState((s) => ({ channelsByServer: { ...s.channelsByServer, s1: [] }, channelsError: { s1: true } })))
    await act(async () => useServersStore.getState().replaceServer(srv('s1')))
    expect(useServersStore.getState().channelsByServer.s1).toBeUndefined()
    expect(useServersStore.getState().channelsError.s1).toBeUndefined()
  })

  it('a lista já estava carregada, com um suspenso: vale ao montar; deslogado não faz nada', async () => {
    useServersStore.setState({ servers: [srv('s1', '2026-12-28T15:00:00Z')] })
    useAuthStore.setState({ status: 'signedOut' } as never)
    const { rerender } = await renderHook(() => useSuspensionLive())
    expect(useServersStore.getState().channelsByServer.s1).toBeDefined()
    await act(async () => useAuthStore.setState({ status: 'signedIn' } as never))
    await rerender(undefined)
    expect(useServersStore.getState().channelsByServer.s1).toBeUndefined()
  })
})
