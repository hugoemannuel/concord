import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { create } from 'zustand'
import { INITIAL_WS_STATUS } from '../../../shared/lib/wsStatus'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import type { ChatState } from '../../chat/store/chatStore'

// A lista de servidores chega, mas um detalhe da barra falha. Stores de verdade; só a API é de mentira.

const api = vi.hoisted(() => ({
  servers: vi.fn(),
  channels: vi.fn(),
  roles: vi.fn(),
  counts: vi.fn()
}))
vi.mock('../api/servers', () => ({ listServers: api.servers }))
vi.mock('../api/channels', () => ({ listChannels: api.channels }))
vi.mock('../api/roles', () => ({ listMyServerRoles: api.roles }))
vi.mock('../../joinrequests/api/joinRequests', () => ({ fetchPendingCounts: api.counts }))
vi.mock('../../joinrequests/store/dismissedPendingStore', () => ({
  useDismissedPendingStore: { getState: () => ({ settle: () => {} }) }
}))
vi.mock('../store/serverLayoutStore', () => ({
  useServerLayoutStore: { getState: () => ({ fetchLayout: async () => {} }) }
}))
vi.mock('../../proposals/store/proposalStore', () => ({
  useProposalStore: {
    getState: () => ({ fetchProposals: async () => {}, fetchMentions: async () => {} })
  }
}))
vi.mock('../../activity/store/presenceActivityStore', () => ({ usePresenceActivityStore: {} }))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ accessToken: 't', user: { id: 'eu' }, sessionEpoch: 1 }) }
}))
vi.mock('../../chat/store/chatStore', async () => {
  const { chatListActions } = await import('../../chat/store/chatListsLoad')
  const useChatStore = create<ChatState>()(
    (set, get) =>
      ({
        channelsByServer: {},
        openServer: () => {},
        closeServer: () => {},
        ...chatListActions(set, get)
      }) as unknown as ChatState
  )
  return { useChatStore }
})

const { useChatStore } = await import('../../chat/store/chatStore')
const { serverList, useServerStore } = await import('../store/serverStore')
const { startServerRailSync } = await import('./serverRailSync')

const channelsOf = (): Record<string, string[]> => useChatStore.getState().channelsByServer
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0))
const back = async (): Promise<void> => {
  await serverList.refresh()
  await settle()
}

let stop: () => void = () => {}
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  for (const call of Object.values(api)) call.mockReset()
  api.servers.mockResolvedValue([{ id: 's1' }, { id: 's2' }])
  api.channels.mockImplementation(async (id: string) => [{ id: `canal-${id}` }])
  api.roles.mockResolvedValue({})
  api.counts.mockResolvedValue({})
  useChatStore.setState({ channelsByServer: {} })
  useServerStore.getState().reset()
  useConnectionStore.setState({
    ws: { ...INITIAL_WS_STATUS, phase: 'open', openedAt: Date.now() - 1000 }
  })
})
afterEach(() => stop())

describe('barra de servidores com um detalhe que falhou', () => {
  it('tudo veio: a volta do foco não pede nada', async () => {
    stop = startServerRailSync()
    await back()
    await back()
    expect(api.servers).toHaveBeenCalledTimes(1)
    expect(api.channels).toHaveBeenCalledTimes(2)
  })

  it('os canais de um servidor falharam: os do outro ficam e a volta do foco completa', async () => {
    api.channels.mockImplementation(async (id: string) => {
      if (id === 's2') throw new Error('rede fora')
      return [{ id: 'canal-s1' }]
    })
    stop = startServerRailSync()
    await back()
    expect(channelsOf()).toEqual({ s1: ['canal-s1'] })

    api.channels.mockImplementation(async (id: string) => [{ id: `canal-${id}` }])
    await back()
    expect(channelsOf()).toEqual({ s1: ['canal-s1'], s2: ['canal-s2'] })

    const before = api.channels.mock.calls.length
    await back()
    expect(api.channels).toHaveBeenCalledTimes(before)
  })

  it.each([
    ['meus cargos', api.roles],
    ['pedidos de entrada', api.counts]
  ])('%s falharam: a volta do foco tenta de novo', async (_, call) => {
    call.mockRejectedValueOnce(new Error('rede fora'))
    stop = startServerRailSync()
    await back()
    expect(call).toHaveBeenCalledTimes(1)
    await back()
    expect(call).toHaveBeenCalledTimes(2)
    await back()
    expect(call).toHaveBeenCalledTimes(2)
  })

  it('404 (servidor antigo, sem a rota) não conta como falha', async () => {
    api.counts.mockRejectedValue(Object.assign(new Error('Not found'), { status: 404 }))
    stop = startServerRailSync()
    await back()
    await back()
    expect(api.counts).toHaveBeenCalledTimes(1)
  })
})
