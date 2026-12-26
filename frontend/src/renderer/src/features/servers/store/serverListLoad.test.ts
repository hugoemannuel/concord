import { beforeEach, describe, expect, it, vi } from 'vitest'
import { noteWsAlive, WS_ALIVE_FOR_MS } from '../../../shared/lib/wsAlive'
import { INITIAL_WS_STATUS } from '../../../shared/lib/wsStatus'
import { useConnectionStore } from '../../../shared/store/connectionStore'

// A lista de servidores: voltar o foco só relê se ela puder estar velha.

const listServers = vi.fn()
const createServer = vi.fn()
vi.mock('../api/servers', () => ({
  listServers: () => listServers(),
  createServer: (...args: unknown[]) => createServer(...args),
  deleteServer: vi.fn(async () => {})
}))
vi.mock('../api/channels', () => ({}))
vi.mock('../api/roles', () => ({}))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ accessToken: 't' }) }
}))

// O node dos testes não tem window: uma de mentira, com o evento focus de verdade.
const fakeWindow = new EventTarget()
vi.stubGlobal('window', fakeWindow)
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

describe('voltar para a janela (evento focus)', () => {
  const focus = async (): Promise<void> => {
    fakeWindow.dispatchEvent(new Event('focus'))
    await vi.waitFor(() => expect(useServerStore.getState().serversLoaded).toBe(true))
  }

  it('lista recente: nenhum pedido, por mais que a pessoa troque de janela', async () => {
    await focus()
    await focus()
    await focus()
    expect(listServers).toHaveBeenCalledTimes(1)
  })

  it('conexão fora do ar: relê', async () => {
    await focus()
    useConnectionStore.setState({ ws: { ...INITIAL_WS_STATUS, phase: 'lost' } })
    await focus()
    expect(listServers).toHaveBeenCalledTimes(2)
  })
})

describe('voltar para a janela depois de o computador dormir', () => {
  it('o WebSocket ainda parece aberto, mas nada chega há tempos: relê', async () => {
    const openedAt = Date.now() - 2 * WS_ALIVE_FOR_MS
    useConnectionStore.setState({ ws: { ...INITIAL_WS_STATUS, phase: 'open', openedAt } })
    noteWsAlive(Date.now())
    await serverList.refresh()
    await serverList.refresh()
    expect(listServers).toHaveBeenCalledTimes(1)

    noteWsAlive(Date.now() - WS_ALIVE_FOR_MS)
    fakeWindow.dispatchEvent(new Event('focus'))
    expect(listServers).toHaveBeenCalledTimes(2)
    noteWsAlive(0)
  })
})

describe('evento no meio de uma leitura', () => {
  const s2 = { id: 's2', name: 'S2', owner_id: 'ana' }
  /** Começa uma leitura cuja resposta (de antes do evento) só chega em `answer`. */
  function slowRead(): { answer: () => Promise<void> } {
    let resolve: (list: unknown) => void = () => {}
    listServers.mockReturnValueOnce(new Promise((r) => (resolve = r)))
    const done = serverList.load()
    return {
      answer: async () => {
        resolve([s1, s2])
        await done
        await vi.waitFor(() => expect(serverList.isFresh()).toBe(true))
      }
    }
  }

  it('servidor apagado: a resposta velha não o deixa de volta na lista', async () => {
    const read = slowRead()
    useServerStore.getState().removeLocalServer('s2')
    await read.answer()
    expect(ids()).toEqual(['s1'])
  })

  it('servidor renomeado: fica o nome novo', async () => {
    useServerStore.setState({ servers: [s1] as never })
    const read = slowRead()
    listServers.mockResolvedValue([{ ...s1, name: 'Novo' }])
    useServerStore.getState().updateLocalServer({ ...s1, name: 'Novo' } as never)
    await read.answer()
    expect(useServerStore.getState().servers[0].name).toBe('Novo')
  })

  it('servidor criado: não some', async () => {
    createServer.mockResolvedValue({ id: 's3', name: 'S3', owner_id: 'ana' })
    const read = slowRead()
    await useServerStore.getState().addServer('S3')
    listServers.mockResolvedValue([s1, s2, { id: 's3', name: 'S3', owner_id: 'ana' }])
    await read.answer()
    expect(ids()).toContain('s3')
  })

  it('servidor que eu apaguei: a leitura que saiu antes não o traz de volta', async () => {
    useServerStore.setState({ servers: [s1, s2] as never })
    const read = slowRead()
    await useServerStore.getState().deleteServer('s2')
    await read.answer()
    expect(ids()).toEqual(['s1'])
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
