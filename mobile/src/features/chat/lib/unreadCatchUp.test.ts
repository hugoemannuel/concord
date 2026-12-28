import { ApiError } from '../../../shared/api/client'
import type { SearchPage, SearchResult } from '../../search/api/search'
import type { Message } from '../api/messages'
import { ASKS_PER_MINUTE, createUnreadCatchUp, type CatchUpDeps } from './unreadCatchUp'

const at = (minute: number): string => `2026-12-28T10:${String(minute).padStart(2, '0')}:00Z`
const msg = (id: string, channelId: string, minute: number): SearchResult => ({ id, channel_id: channelId, author_id: 'ana', content: 'oi', created_at: at(minute) }) as SearchResult
const page = (results: SearchResult[], total = results.length): SearchPage => ({ results, total, total_capped: false, offset: 0, limit: 50 })

function setup(over: Partial<CatchUpDeps> = {}) {
  const seen: Record<string, string> = { s1: at(0), s2: at(0) }
  const search = jest.fn<Promise<SearchPage>, [string, URLSearchParams]>().mockResolvedValue(page([]))
  const add = jest.fn()
  const deps: CatchUpDeps = {
    servers: () => ['s1', 's2'],
    myId: () => 'eu',
    openChannel: () => null,
    search,
    decide: () => ({ unread: true, mention: false }),
    add,
    seenUntil: (id) => seen[id],
    advance: (id, when) => {
      if (!seen[id] || Date.parse(when) > Date.parse(seen[id])) seen[id] = when
    },
    ...over
  }
  return { seen, search, add, catchUp: createUnreadCatchUp(deps) }
}

const settle = () => jest.advanceTimersByTimeAsync(0)
const asked = (search: jest.Mock) => search.mock.calls.map(([id]) => id)

beforeEach(() => jest.useFakeTimers({ now: Date.parse(at(30)) }))
afterEach(() => jest.useRealTimers())

describe('createUnreadCatchUp', () => {
  // Regressão: com o app em segundo plano as mensagens de canal não chegavam e, ao voltar, nada acendia.
  it('ao abrir a conexão, conta o que chegou em cada servidor enquanto o app estava fechado', async () => {
    const { catchUp, search, add, seen } = setup()
    search.mockImplementation(async (id) => page(id === 's1' ? [msg('m2', 'c1', 9), msg('m1', 'c1', 8)] : []))
    catchUp.start()
    await settle()
    expect(asked(search)).toEqual(['s1', 's2'])
    expect(add.mock.calls.map(([channel, server]) => [channel, server])).toEqual([['c1', 's1'], ['c1', 's1']])
    expect(seen).toEqual({ s1: at(9), s2: at(0) })
  })

  it('a primeira vez do servidor neste aparelho não acende nada: só marca de onde contar', async () => {
    const { catchUp, search, seen } = setup({ servers: () => ['novo'] })
    catchUp.start()
    await settle()
    expect(search).not.toHaveBeenCalled()
    expect(Date.parse(seen.novo)).toBe(Date.parse(at(30)))
  })

  it('a mensagem que chegou ao vivo enquanto a busca corria não conta duas vezes', async () => {
    let answer: (p: SearchPage) => void = () => {}
    const { catchUp, search, add, seen } = setup({ servers: () => ['s1'] })
    search.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    catchUp.start()
    await settle()
    catchUp.noteLive(msg('m2', 'c1', 10) as Message, 's1')
    expect(seen.s1).toBe(at(0))
    answer(page([msg('m2', 'c1', 10), msg('m1', 'c2', 9)]))
    await settle()
    expect(add.mock.calls.map(([channel]) => channel)).toEqual(['c2'])
    expect(seen.s1).toBe(at(10))
    catchUp.noteLive(msg('m3', 'c1', 11) as Message, 's1')
    expect(seen.s1).toBe(at(11))
  })

  it('o canal na tela, ou aberto enquanto a busca corria, já foi lido', async () => {
    let answer: (p: SearchPage) => void = () => {}
    const { catchUp, search, add } = setup({ servers: () => ['s1'], openChannel: () => 'c1' })
    search.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    catchUp.start()
    await settle()
    catchUp.noteOpened('c2')
    answer(page([msg('m3', 'c3', 9), msg('m2', 'c2', 9), msg('m1', 'c1', 9)]))
    await settle()
    expect(add.mock.calls.map(([channel]) => channel)).toEqual(['c3'])
  })

  it('falhou num servidor: segue nos outros e retoma de onde estava na próxima conexão', async () => {
    const { catchUp, search, add, seen } = setup()
    search.mockRejectedValueOnce(new Error('rede'))
    catchUp.start()
    await settle()
    expect(asked(search)).toEqual(['s1', 's2'])
    expect(seen.s1).toBe(at(0))
    search.mockImplementation(async (id) => page(id === 's1' ? [msg('m1', 'c1', 5)] : []))
    catchUp.start()
    await settle()
    expect(add).toHaveBeenCalledTimes(1)
  })

  it('conexão que cai e volta sem parar não estoura o limite de buscas: espera o minuto virar', async () => {
    const { catchUp, search } = setup()
    for (let i = 0; i < 20; i++) {
      catchUp.start()
      await settle()
    }
    expect(search).toHaveBeenCalledTimes(ASKS_PER_MINUTE)
    await jest.advanceTimersByTimeAsync(60_000)
    expect(search.mock.calls.length).toBeGreaterThan(ASKS_PER_MINUTE)
  })

  it('o servidor pediu calma (429): espera e tenta o mesmo de novo', async () => {
    const { catchUp, search } = setup({ servers: () => ['s1'] })
    search.mockRejectedValueOnce(new ApiError(429, 'too many searches'))
    catchUp.start()
    await settle()
    expect(search).toHaveBeenCalledTimes(1)
    await jest.advanceTimersByTimeAsync(60_000)
    expect(search).toHaveBeenCalledTimes(2)
  })

  it('espera a conta e as preferências carregarem; saiu da conta, para', async () => {
    let me: string | null = null
    const { catchUp, search } = setup({ myId: () => me, servers: () => ['s1'] })
    catchUp.start()
    await jest.advanceTimersByTimeAsync(3000)
    expect(search).not.toHaveBeenCalled()
    catchUp.stop()
    me = 'eu'
    await jest.advanceTimersByTimeAsync(3000)
    expect(search).not.toHaveBeenCalled()
    catchUp.start()
    await settle()
    expect(search).toHaveBeenCalledTimes(1)
  })
})
