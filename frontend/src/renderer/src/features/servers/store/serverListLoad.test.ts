import { beforeEach, describe, expect, it, vi } from 'vitest'
import { INITIAL_WS_STATUS } from '../../../shared/lib/wsStatus'
import { useConnectionStore } from '../../../shared/store/connectionStore'

// A lista de servidores: voltar o foco só relê se ela puder estar velha.

const listServers = vi.fn()
const createServer = vi.fn()
vi.mock('../api/servers', () => ({
  listServers: () => listServers(),
  createServer: (...args: unknown[]) => createServer(...args)
}))
vi.mock('../api/channels', () => ({}))
vi.mock('../api/roles', () => ({}))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ accessToken: 't' }) }
}))

const { serverList, useServerStore } = await import('./serverStore')
const { onServerListRead } = await import('./serverListLoad')
const s1 = { id: 's1', name: 'S1', owner_id: 'ana' }
const ids = (): string[] => useServerStore.getState().servers.map((s) => s.id)

beforeEach(() => {
  listServers.mockReset()
  listServers.mockResolvedValue([s1])
  useConnectionStore.setState({
    ws: { ...INITIAL_WS_STATUS, phase: 'open', openedAt: Date.now() - 1000 }
  })
  useServerStore.getState().reset()
})

describe('serverList', () => {
  it('voltar o foco logo depois da carga não pede de novo', async () => {
    await serverList.refresh()
    await serverList.refresh()
    expect(listServers).toHaveBeenCalledTimes(1)
    expect(ids()).toEqual(['s1'])
  })

  it('fetchServers (entrou num servidor, reconectou) pede sempre', async () => {
    await serverList.refresh()
    await useServerStore.getState().fetchServers()
    expect(listServers).toHaveBeenCalledTimes(2)
  })

  it('a leitura que falhou não conta: o foco seguinte tenta de novo', async () => {
    listServers.mockRejectedValueOnce(new Error('rede fora'))
    await serverList.refresh()
    await serverList.refresh()
    expect(listServers).toHaveBeenCalledTimes(2)
    expect(ids()).toEqual(['s1'])
  })

  it('sair da conta esquece a leitura', async () => {
    await serverList.refresh()
    useServerStore.getState().reset()
    await serverList.refresh()
    expect(listServers).toHaveBeenCalledTimes(2)
  })

  it('avisa quem depende da lista só quando ela chega de verdade', async () => {
    const read = vi.fn()
    const stop = onServerListRead(read)
    listServers.mockRejectedValueOnce(new Error('rede fora'))
    await serverList.refresh()
    expect(read).not.toHaveBeenCalled()
    await serverList.refresh()
    expect(read).toHaveBeenCalledTimes(1)
    stop()
    await serverList.load()
    expect(read).toHaveBeenCalledTimes(1)
  })
})

it('criar servidor: a lista relida pelo aviso server:joined não duplica o novo', async () => {
  createServer.mockImplementation(async () => {
    // O aviso chegou antes da resposta e a lista já traz o servidor.
    await useServerStore.getState().fetchServers()
    return s1
  })
  await useServerStore.getState().addServer('S1')
  expect(ids()).toEqual(['s1'])
})
