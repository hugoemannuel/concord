import { beforeEach, describe, expect, it, vi } from 'vitest'

// O que a barra de servidores carrega e quando relê: só o que a mudança pede.

const h = vi.hoisted(() => ({
  servers: [] as { id: string; name?: string }[],
  onStore: null as (() => void) | null,
  onRead: null as (() => void) | null,
  refresh: vi.fn(async () => {}),
  layout: vi.fn(async () => {}),
  proposals: vi.fn(async () => {}),
  mentions: vi.fn(async () => {}),
  roles: vi.fn(async () => {}),
  counts: vi.fn(async () => {}),
  channels: vi.fn<(ids: string[]) => Promise<void>>(async () => {}),
  open: vi.fn(),
  close: vi.fn()
}))
vi.mock('../store/serverStore', () => ({
  serverList: { refresh: h.refresh },
  useServerStore: {
    getState: () => ({ servers: h.servers }),
    subscribe: (listener: () => void) => {
      h.onStore = listener
      return () => (h.onStore = null)
    }
  }
}))
vi.mock('../store/serverListLoad', () => ({
  onServerListRead: (listener: () => void) => {
    h.onRead = listener
    return () => (h.onRead = null)
  }
}))
vi.mock('../store/serverLayoutStore', () => ({
  useServerLayoutStore: { getState: () => ({ fetchLayout: h.layout }) }
}))
vi.mock('../store/myRolesStore', () => ({
  useMyRolesStore: { getState: () => ({ fetchMyRoles: h.roles }) }
}))
vi.mock('../../proposals/store/proposalStore', () => ({
  useProposalStore: { getState: () => ({ fetchProposals: h.proposals, fetchMentions: h.mentions }) }
}))
vi.mock('../../joinrequests/store/pendingCountsStore', () => ({
  usePendingCountsStore: { getState: () => ({ load: h.counts }) }
}))
vi.mock('../../chat/store/chatStore', () => ({
  useChatStore: {
    getState: () => ({ fetchChannelsForServers: h.channels, openServer: h.open, closeServer: h.close })
  }
}))

const { startServerRailSync } = await import('./serverRailSync')

const tick = async (): Promise<void> => {
  await Promise.resolve()
  await Promise.resolve()
}
/** Muda a lista no store, como um evento ou uma leitura faria. */
const put = (...ids: string[]): void => {
  h.servers = ids.map((id) => ({ id }))
  h.onStore?.()
}
/** A lista chegou do servidor: grava e avisa no mesmo tick. */
async function read(...ids: string[]): Promise<void> {
  put(...ids)
  h.onRead?.()
  await tick()
}
const reloads = (): number[] => [h.channels, h.roles, h.counts].map((f) => f.mock.calls.length)

let stop: () => void = () => {}
beforeEach(() => {
  stop()
  vi.clearAllMocks()
  h.servers = []
  stop = startServerRailSync()
})

describe('startServerRailSync', () => {
  it('ao montar, carrega a lista, o layout e as propostas; sem servidor, mais nada', async () => {
    await tick()
    for (const load of [h.refresh, h.layout, h.proposals, h.mentions]) {
      expect(load).toHaveBeenCalledTimes(1)
    }
    expect(reloads()).toEqual([0, 0, 0])
  })

  it('a lista chegou: uma leitura de canais, cargos e pedidos, e escuta cada servidor', async () => {
    await read('s1', 's2')
    expect(reloads()).toEqual([1, 1, 1])
    expect(h.channels).toHaveBeenCalledWith(['s1', 's2'])
    expect(h.open.mock.calls.flat()).toEqual(['s1', 's2'])
  })

  it('servidor editado (server:update troca o array): nenhum pedido', async () => {
    await read('s1', 's2')
    put('s1', 's2')
    await tick()
    expect(reloads()).toEqual([1, 1, 1])
    expect(h.open).toHaveBeenCalledTimes(2)
    expect(h.close).not.toHaveBeenCalled()
  })

  it('a mesma lista relida (reconexão, 5 min): relê o resto e repete a escuta', async () => {
    await read('s1')
    await read('s1')
    expect(reloads()).toEqual([2, 2, 2])
    expect(h.open.mock.calls.flat()).toEqual(['s1', 's1'])
    expect(h.close).not.toHaveBeenCalled()
  })

  it('entrou num e saiu de outro: escuta o novo, larga o antigo e relê', async () => {
    await read('s1', 's2')
    h.open.mockClear()
    put('s2', 's3')
    await tick()
    expect(h.open.mock.calls.flat()).toEqual(['s3'])
    expect(h.close.mock.calls.flat()).toEqual(['s1'])
    expect(reloads()).toEqual([2, 2, 2])
  })

  it('montar de novo com a lista já carregada carrega o resto uma vez', async () => {
    stop()
    vi.clearAllMocks()
    h.servers = [{ id: 's1' }]
    stop = startServerRailSync()
    await tick()
    expect(reloads()).toEqual([1, 1, 1])
    expect(h.open).toHaveBeenCalledWith('s1')
  })

  it('ao desmontar, larga todos e para de ouvir', async () => {
    await read('s1', 's2')
    stop()
    expect(h.close.mock.calls.flat()).toEqual(['s1', 's2'])
    expect(h.onStore).toBeNull()
    expect(h.onRead).toBeNull()
    stop = () => {}
  })
})
