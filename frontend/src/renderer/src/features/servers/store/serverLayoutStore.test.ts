import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RailLayoutItem } from '../lib/serverRailLayout'

const getLayoutMock = vi.fn()
const saveLayoutMock = vi.fn()

vi.mock('../api/serverLayout', () => ({
  getServerLayout: (...args: unknown[]) => getLayoutMock(...args),
  saveServerLayout: (...args: unknown[]) => saveLayoutMock(...args)
}))

vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ accessToken: 'tok-1' }) }
}))

const { useServerLayoutStore } = await import('./serverLayoutStore')

beforeEach(() => {
  getLayoutMock.mockReset()
  saveLayoutMock.mockReset()
  useServerLayoutStore.getState().reset()
})

describe('serverLayoutStore', () => {
  it('fetchLayout busca e guarda a lista do servidor', async () => {
    const items: RailLayoutItem[] = [{ kind: 'server', server_id: 's1' }]
    getLayoutMock.mockResolvedValueOnce(items)
    await useServerLayoutStore.getState().fetchLayout()
    expect(useServerLayoutStore.getState().items).toEqual(items)
    expect(useServerLayoutStore.getState().loaded).toBe(true)
  })

  it('saveLayout aplica otimisticamente e confirma com o retorno da API', async () => {
    const optimistic: RailLayoutItem[] = [
      { kind: 'folder', id: 'f1', name: 'Jogos', server_ids: ['s2', 's1'] }
    ]
    saveLayoutMock.mockImplementationOnce(async (x: RailLayoutItem[]) => x)
    await useServerLayoutStore.getState().saveLayout(optimistic)
    expect(useServerLayoutStore.getState().items).toEqual(optimistic)
  })

  it('saveLayout desfaz em caso de erro da API', async () => {
    const initial: RailLayoutItem[] = [{ kind: 'server', server_id: 's1' }]
    useServerLayoutStore.setState({ items: initial })
    saveLayoutMock.mockRejectedValueOnce(new Error('falha'))
    await expect(
      useServerLayoutStore.getState().saveLayout([{ kind: 'server', server_id: 's2' }])
    ).rejects.toThrow('falha')
    expect(useServerLayoutStore.getState().items).toEqual(initial)
  })

  it('toggleFolder alterna o estado recolhido/expandido da pasta', () => {
    expect(useServerLayoutStore.getState().collapsedFolders.f1).toBeFalsy()
    useServerLayoutStore.getState().toggleFolder('f1')
    expect(useServerLayoutStore.getState().collapsedFolders.f1).toBe(true)
    useServerLayoutStore.getState().toggleFolder('f1')
    expect(useServerLayoutStore.getState().collapsedFolders.f1).toBe(false)
  })

  it('handleWsEvent atualiza o layout quando chega server:layout', () => {
    const next: RailLayoutItem[] = [{ kind: 'server', server_id: 's3' }]
    useServerLayoutStore.getState().handleWsEvent({
      type: 'server:layout',
      payload: { items: next }
    })
    expect(useServerLayoutStore.getState().items).toEqual(next)
  })

  it('dois saveLayout rápidos coalescem e ignoram eco WS intermediário em voo', async () => {
    const resolvers: Array<(value: RailLayoutItem[]) => void> = []
    saveLayoutMock.mockImplementation(
      () =>
        new Promise<RailLayoutItem[]>((resolve) => {
          resolvers.push(resolve)
        })
    )

    const a: RailLayoutItem[] = [{ kind: 'server', server_id: 's1' }]
    const b: RailLayoutItem[] = [{ kind: 'server', server_id: 's2' }]
    const c: RailLayoutItem[] = [{ kind: 'server', server_id: 's3' }]

    const p1 = useServerLayoutStore.getState().saveLayout(a)
    const p2 = useServerLayoutStore.getState().saveLayout(b)
    const p3 = useServerLayoutStore.getState().saveLayout(c)

    expect(useServerLayoutStore.getState().items).toEqual(c)
    // Eco WS do primeiro envio chega enquanto ainda há envio pendente: não pode puxar de volta.
    useServerLayoutStore.getState().handleWsEvent({
      type: 'server:layout',
      payload: { items: a }
    })
    expect(useServerLayoutStore.getState().items).toEqual(c)

    resolvers[0](a)
    await p1
    expect(useServerLayoutStore.getState().items).toEqual(c)
    expect(saveLayoutMock).toHaveBeenCalledTimes(2)
    expect(saveLayoutMock).toHaveBeenNthCalledWith(2, c)

    resolvers[1](c)
    await Promise.all([p2, p3])
    expect(useServerLayoutStore.getState().items).toEqual(c)
  })

  it('saveLayout em erro restaura o último layout confirmado pelo servidor', async () => {
    const confirmed: RailLayoutItem[] = [{ kind: 'server', server_id: 's1' }]
    getLayoutMock.mockResolvedValueOnce(confirmed)
    await useServerLayoutStore.getState().fetchLayout()

    saveLayoutMock.mockRejectedValueOnce(new Error('rede'))
    await expect(
      useServerLayoutStore.getState().saveLayout([{ kind: 'server', server_id: 's2' }])
    ).rejects.toThrow('rede')
    expect(useServerLayoutStore.getState().items).toEqual(confirmed)
  })

  it('se A salva com sucesso enquanto B está na fila e B falha, faz rollback para A (não para S0)', async () => {
    const s0: RailLayoutItem[] = [{ kind: 'server', server_id: 's0' }]
    const a: RailLayoutItem[] = [{ kind: 'server', server_id: 's1' }]
    const b: RailLayoutItem[] = [{ kind: 'server', server_id: 's2' }]
    getLayoutMock.mockResolvedValueOnce(s0)
    await useServerLayoutStore.getState().fetchLayout()

    let resolveA!: (value: RailLayoutItem[]) => void
    let rejectB!: (err: unknown) => void
    saveLayoutMock
      .mockImplementationOnce(
        () =>
          new Promise<RailLayoutItem[]>((resolve) => {
            resolveA = resolve
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise<RailLayoutItem[]>((_resolve, reject) => {
            rejectB = reject
          })
      )

    const pA = useServerLayoutStore.getState().saveLayout(a)
    const pB = useServerLayoutStore.getState().saveLayout(b)

    resolveA(a)
    await pA
    rejectB(new Error('falha em B'))
    await expect(pB).rejects.toThrow('falha em B')
    expect(useServerLayoutStore.getState().items).toEqual(a)
  })
})
