// Quando reler uma lista que o WebSocket mantém em dia (amigos, servidores).
// Puro: quem chama diz como buscar e desde quando a conexão está aberta.

/** Rede de segurança: mais velha que isso, a lista é relida mesmo sem aviso de mudança. */
export const LIST_MAX_AGE_MS = 5 * 60_000

/**
 * Leitura que passa disso é largada, para não segurar as seguintes (a resposta pode
 * parar no meio, e o limite do cliente só vale até os cabeçalhos). Folga para o
 * pior caso de verdade: pedido, renovação do login e o pedido de novo, 15 s cada.
 */
export const READ_DEADLINE_MS = 45_000

export interface ListLoaderDeps {
  /**
   * Busca e guarda a lista; true = veio tudo. Não rejeita. Com `isCurrent()`
   * falso a leitura foi largada (prazo, saiu da conta): não guarda nada.
   */
  run: (isCurrent: () => boolean) => Promise<boolean>
  /** Desde quando os avisos do WebSocket chegam (null = não chegam). */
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
  /**
   * A lista mudou aqui mesmo (evento, ação), sem leitura. Se houver uma no ar, a
   * resposta pode ser de antes e desfazer a mudança: relê depois dela.
   */
  changed: () => void
  /** Algo que vem junto com a lista falhou: ela não vale como recente. */
  incomplete: () => void
  /** Lida há pouco e com todos os avisos recebidos desde então. */
  isFresh: () => boolean
  /** Saiu da conta: esquece o que foi lido e o que está no ar. */
  reset: () => void
}

/** O resultado do trabalho, ou false se ele passar do prazo. */
function within(work: Promise<boolean>, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout>
  const deadline = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), ms)
  })
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer))
}

/** Uma leitura no ar. */
interface Reading {
  done: Promise<void>
  /** `incomplete()` chegou antes de ela terminar. */
  spoiled: boolean
}

export function createListLoader({ run, liveSince, now = Date.now }: ListLoaderDeps): ListLoader {
  let reading: Reading | null = null
  let queued: Promise<void> | null = null
  /** Quando saiu a última leitura completa. */
  let loadedAt: number | null = null

  const start = (): Promise<void> => {
    const startedAt = now()
    const mine: Reading = { done: Promise.resolve(), spoiled: false }
    const isCurrent = (): boolean => reading === mine
    reading = mine
    loadedAt = null
    mine.done = within(run(isCurrent), READ_DEADLINE_MS).then((ok) => {
      if (!isCurrent()) return
      reading = null
      if (ok && !mine.spoiled) loadedAt = startedAt
    })
    return mine.done
  }

  const load = (): Promise<void> => {
    if (!reading) return start()
    const next: Promise<void> =
      queued ??
      reading.done.then(() => {
        if (queued !== next) return
        queued = null
        return start()
      })
    queued = next
    return next
  }

  const isFresh = (): boolean => {
    const since = liveSince()
    if (loadedAt === null || since === null) return false
    return loadedAt >= since && now() - loadedAt < LIST_MAX_AGE_MS
  }

  return {
    load,
    refresh() {
      if (reading) return reading.done
      return isFresh() ? Promise.resolve() : start()
    },
    changed() {
      if (reading) void load()
    },
    incomplete() {
      loadedAt = null
      if (reading) reading.spoiled = true
    },
    isFresh,
    reset() {
      reading = null
      queued = null
      loadedAt = null
    }
  }
}
