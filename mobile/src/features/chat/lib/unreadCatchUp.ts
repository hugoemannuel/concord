import { ApiError } from '../../../shared/api/client'
import type { SearchPage, SearchResult } from '../../search/api/search'
import type { Message } from '../api/messages'
import type { UnreadHit } from '../store/unreadStore'
import { MISSED_PAGE, missedHits, missedParams } from './missedMessages'

// Com o app em segundo plano a conexão fecha e as mensagens de canal não chegam. O servidor não guarda não lida por
// canal, então quem conta é o app: ao abrir a conexão, pergunta a cada servidor o que chegou depois da última
// mensagem que este aparelho viu. Usa a busca de mensagens (só ela responde por servidor inteiro, já com as permissões).

/** Páginas por servidor: passou disso, a bolinha já está acesa e o número exato não aparece em lugar nenhum. */
const MAX_PAGES = 3
/** O servidor aceita 30 buscas por minuto por pessoa; a busca que ela faz na tela usa o mesmo limite. */
export const ASKS_PER_MINUTE = 12
const MINUTE = 60_000
const READY_RETRY_MS = 1000

export interface CatchUpDeps {
  /** Os meus servidores, o aberto na frente. */
  servers: () => string[]
  /** O meu id, quando a conta e as preferências de aviso já carregaram; antes disso, null. */
  myId: () => string | null
  /** O canal na tela agora. */
  openChannel: () => string | null
  search: (serverId: string, params: URLSearchParams) => Promise<SearchPage>
  decide: (message: SearchResult, serverId: string) => UnreadHit
  add: (channelId: string, serverId: string, hit: UnreadHit) => void
  seenUntil: (serverId: string) => string | undefined
  advance: (serverId: string, at: string) => void
}

/** Uma conexão aberta: o que já foi conferido nela e o que chegou ao vivo enquanto não era. */
interface Round {
  done: Set<string>
  failed: Set<string>
  counted: Set<string>
  opened: Set<string>
  /** A última mensagem ao vivo de cada servidor ainda não conferido. */
  live: Map<string, string>
  running: boolean
}

export interface UnreadCatchUp {
  /** A conexão abriu (a primeira inclusive): confere tudo de novo. */
  start: () => void
  /** Entrou num servidor, ou a lista chegou depois da conexão. */
  serversChanged: () => void
  /** Mensagem de canal que chegou ao vivo (contada ou não). */
  noteLive: (message: Message, serverId: string) => void
  noteOpened: (channelId: string) => void
  stop: () => void
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const isRateLimited = (err: unknown): boolean => err instanceof ApiError && err.status === 429

export function createUnreadCatchUp(deps: CatchUpDeps): UnreadCatchUp {
  let round: Round | null = null
  let asks: number[] = []

  /** Espera a vez, se já pediu demais no último minuto (conexão que cai e volta sem parar). false = a conexão já é outra. */
  async function takeTurn(r: Round): Promise<boolean> {
    const now = Date.now()
    asks = asks.filter((at) => now - at < MINUTE)
    if (asks.length >= ASKS_PER_MINUTE) await wait(asks[0] + MINUTE - now)
    if (r !== round) return false
    asks.push(Date.now())
    return true
  }

  async function missedIn(r: Round, serverId: string, since: string): Promise<SearchResult[]> {
    const results: SearchResult[] = []
    for (let page = 0; page < MAX_PAGES && (await takeTurn(r)); page++) {
      const { results: found, total } = await deps.search(serverId, missedParams(since, page * MISSED_PAGE))
      results.push(...found)
      if (results.length >= total || found.length === 0) break
    }
    return results
  }

  function apply(r: Round, serverId: string, since: string, myId: string, results: SearchResult[]): void {
    const context = { since, myId, counted: r.counted, opened: r.opened, decide: (m: SearchResult) => deps.decide(m, serverId) }
    missedHits(results, context).forEach(({ channelId, hit }) => deps.add(channelId, serverId, hit))
    r.done.add(serverId)
    const newest = [results[0]?.created_at, r.live.get(serverId)]
    newest.forEach((at) => at && deps.advance(serverId, at))
  }

  async function catchUp(r: Round, serverId: string, myId: string): Promise<void> {
    const since = deps.seenUntil(serverId)
    // Primeira vez deste servidor neste aparelho: nada para comparar, conta daqui para a frente.
    if (!since) {
      r.done.add(serverId)
      return deps.advance(serverId, r.live.get(serverId) ?? new Date().toISOString())
    }
    try {
      const results = await missedIn(r, serverId, since)
      if (r === round) apply(r, serverId, since, myId, results)
    } catch (err) {
      if (isRateLimited(err)) await wait(MINUTE)
      // Sem rede ou sem acesso: fica para a próxima conexão, de onde estava.
      else r.failed.add(serverId)
    }
  }

  async function run(r: Round): Promise<void> {
    if (r.running) return
    r.running = true
    while (r === round) {
      const next = deps.servers().find((id) => !r.done.has(id) && !r.failed.has(id))
      if (!next) break
      const myId = deps.myId()
      if (myId) await catchUp(r, next, myId)
      else await wait(READY_RETRY_MS)
    }
    r.running = false
  }

  return {
    start: () => {
      const open = deps.openChannel()
      round = { done: new Set(), failed: new Set(), counted: new Set(), opened: new Set(open ? [open] : []), live: new Map(), running: false }
      void run(round)
    },
    serversChanged: () => {
      if (round) void run(round)
    },
    noteLive: (message, serverId) => {
      if (!round || round.done.has(serverId)) return deps.advance(serverId, message.created_at)
      round.counted.add(message.id)
      round.live.set(serverId, message.created_at)
    },
    noteOpened: (channelId) => {
      round?.opened.add(channelId)
    },
    stop: () => {
      round = null
    }
  }
}
