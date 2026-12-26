import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createListLoader, LIST_MAX_AGE_MS } from './listLoader'

// Uma lista que o WebSocket mantém em dia: quando vale pedir de novo.

let now = 0
let liveSince: number | null = 0
/** Cada leitura no ar; resolver com true = veio tudo. */
let runs: { finish: (ok: boolean) => void }[] = []
const run = vi.fn(() => new Promise<boolean>((finish) => runs.push({ finish })))
const make = (): ReturnType<typeof createListLoader> =>
  createListLoader({ run, liveSince: () => liveSince, now: () => now })

const flush = async (): Promise<void> => {
  for (let i = 0; i < 6; i++) await Promise.resolve()
}

async function loaded(ok = true): Promise<ReturnType<typeof createListLoader>> {
  const loader = make()
  void loader.load()
  runs[0].finish(ok)
  await flush()
  return loader
}

beforeEach(() => {
  now = 1000
  liveSince = 0
  runs = []
  run.mockClear()
})

describe('refresh (voltar o foco, abrir uma tela)', () => {
  it('a primeira vez busca', () => {
    void make().refresh()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('várias telas abrindo juntas esperam a mesma leitura', async () => {
    const loader = make()
    const all = [loader.refresh(), loader.refresh(), loader.refresh()]
    runs[0].finish(true)
    await Promise.all(all)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('lida há pouco, com o WebSocket aberto desde antes: não busca', async () => {
    const loader = await loaded()
    now += LIST_MAX_AGE_MS - 1
    await loader.refresh()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('passou da idade máxima: busca', async () => {
    const loader = await loaded()
    now += LIST_MAX_AGE_MS
    void loader.refresh()
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('WebSocket fora do ar: busca sempre, porque nenhum aviso chega', async () => {
    const loader = await loaded()
    liveSince = null
    void loader.refresh()
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('o WebSocket caiu e voltou depois da leitura: busca, um aviso pode ter se perdido', async () => {
    const loader = await loaded()
    now += 10
    liveSince = now
    void loader.refresh()
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('a leitura falhou: a próxima volta tenta de novo', async () => {
    const loader = await loaded(false)
    void loader.refresh()
    expect(run).toHaveBeenCalledTimes(2)
  })
})

describe('load (algo mudou)', () => {
  it('busca mesmo com a lista recente', async () => {
    const loader = await loaded()
    void loader.load()
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('mudança no meio de uma leitura: relê uma vez depois dela, não uma por aviso', async () => {
    const loader = make()
    void loader.load()
    const after = [loader.load(), loader.load(), loader.load()]
    let done = false
    void Promise.all(after).then(() => (done = true))
    expect(run).toHaveBeenCalledTimes(1)

    runs[0].finish(true)
    await flush()
    expect(run).toHaveBeenCalledTimes(2)
    expect(done).toBe(false) // a leitura que já estava no ar não conta como resposta

    runs[1].finish(true)
    await flush()
    expect(done).toBe(true)
    expect(run).toHaveBeenCalledTimes(2)
  })
})

describe('reset (saiu da conta)', () => {
  it('a conta seguinte não espera nem herda a leitura da anterior', async () => {
    const loader = make()
    void loader.load()
    loader.reset()
    void loader.load()
    expect(run).toHaveBeenCalledTimes(2)
    runs[0].finish(true)
    await flush()
    // A resposta velha não marca a lista nova como lida.
    expect(loader.isFresh()).toBe(false)
  })

  it('a releitura que esperava na fila não sai mais', async () => {
    const loader = make()
    void loader.load()
    void loader.load()
    loader.reset()
    runs[0].finish(true)
    await flush()
    expect(run).toHaveBeenCalledTimes(1)
  })
})
