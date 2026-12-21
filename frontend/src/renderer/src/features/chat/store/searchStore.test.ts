import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import type { SearchPage } from '../api/search'

const api = vi.hoisted(() => ({ searchMessages: vi.fn() }))
vi.mock('../api/search', () => api)
const { useSearchStore } = await import('./searchStore')

const store = (): ReturnType<typeof useSearchStore.getState> => useSearchStore.getState()
const server = { kind: 'server' as const, id: 's1' }
const page = (total: number): SearchPage => ({ results: [], total, total_capped: false, offset: 0, limit: 25 })
const sent = (call = 0): URLSearchParams => api.searchMessages.mock.calls[call][1]

beforeEach(() => {
  vi.resetAllMocks()
  store().close()
})

describe('searchStore', () => {
  it('no servidor pede também as mensagens de tópicos; na DM, não', async () => {
    api.searchMessages.mockResolvedValue(page(3))
    await store().run(server, 'carvão')
    expect(sent().get('topics')).toBe('1')
    expect(store()).toMatchObject({ loading: false, error: null, page: page(3) })
    await store().run({ kind: 'conversation', id: 'd1' }, 'carvão')
    expect(sent(1).has('topics')).toBe(false)
  })

  it('busca vazia não faz nada; filtro inválido avisa sem ir ao servidor', async () => {
    await store().run(server, '  ')
    expect(store().scope).toBeNull()
    await store().run(server, 'authorType:gato')
    expect(store().error).toContain('authorType')
    expect(api.searchMessages).not.toHaveBeenCalled()
  })

  it('resposta velha não troca a nova; ordem e página repetem a busca', async () => {
    let release: (value: SearchPage) => void = () => {}
    api.searchMessages.mockReturnValueOnce(new Promise((resolve) => (release = resolve)))
    const slow = store().run(server, 'a')
    api.searchMessages.mockResolvedValue(page(2))
    await store().run(server, 'b')
    release(page(99))
    await slow
    expect(store().page?.total).toBe(2)
    store().setSort('oldest')
    store().goTo(25)
    expect(sent(3).get('offset')).toBe('25')
    expect(sent(3).get('sort')).toBe('oldest')
  })

  it.each([
    [429, 'Muitas buscas seguidas'],
    [404, 'não tem acesso'],
    [0, 'Sem conexão'],
    [500, 'Não foi possível buscar']
  ])('erro %i em português', async (status, text) => {
    api.searchMessages.mockRejectedValue(new ApiError(status, 'x'))
    await store().run(server, 'a')
    expect(store().error).toContain(text)
  })
})
