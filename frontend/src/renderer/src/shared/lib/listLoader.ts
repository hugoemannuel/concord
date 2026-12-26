// Quando reler uma lista que o WebSocket mantém em dia (amigos, servidores).
// Puro: quem chama diz como buscar e desde quando a conexão está aberta.

/** Rede de segurança: mais velha que isso, a lista é relida mesmo sem aviso de mudança. */
export const LIST_MAX_AGE_MS = 5 * 60_000

export interface ListLoaderDeps {
  /** Busca e guarda a lista; true = veio tudo. Não rejeita. */
  run: () => Promise<boolean>
  /** Desde quando o WebSocket está aberto (null = fora do ar). */
  liveSince: () => number | null
  now?: () => number
}

export interface ListLoader {
  /**
   * Algo mudou: relê. Com uma leitura no ar, relê uma vez depois dela, porque a
   * que está no ar pode ter saído antes da mudança.
   */
  load: () => Promise<void>
  /**
   * A tela abriu ou a janela voltou: relê só se a lista puder estar velha. Com
   * uma leitura no ar, espera por ela.
   */
  refresh: () => Promise<void>
  /** Lida há pouco e com todos os avisos recebidos desde então. */
  isFresh: () => boolean
  /** Saiu da conta: esquece o que foi lido e o que está no ar. */
  reset: () => void
}

export function createListLoader({ run, liveSince, now = Date.now }: ListLoaderDeps): ListLoader {
  let running: Promise<void> | null = null
  let queued: Promise<void> | null = null
  /** Quando saiu a última leitura completa. */
  let loadedAt: number | null = null
  /** Muda no reset: o que ficou no ar da conta anterior não mexe mais aqui. */
  let session = 0

  const start = (): Promise<void> => {
    const mine = session
    const startedAt = now()
    loadedAt = null
    running = run().then((ok) => {
      if (mine !== session) return
      running = null
      if (ok) loadedAt = startedAt
    })
    return running
  }

  const isFresh = (): boolean => {
    const since = liveSince()
    if (loadedAt === null || since === null) return false
    return loadedAt >= since && now() - loadedAt < LIST_MAX_AGE_MS
  }

  return {
    load() {
      if (!running) return start()
      const mine = session
      queued ??= running.then(() => {
        if (mine !== session) return
        queued = null
        return start()
      })
      return queued
    },
    refresh() {
      if (running) return running
      return isFresh() ? Promise.resolve() : start()
    },
    isFresh,
    reset() {
      session++
      running = null
      queued = null
      loadedAt = null
    }
  }
}
