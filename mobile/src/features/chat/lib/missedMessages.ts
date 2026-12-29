import type { SearchResult } from '../../search/api/search'
import type { UnreadHit } from '../store/unreadStore'

const DAY_MIN = 24 * 60
const DAY_MS = DAY_MIN * 60_000
/** O maior fuso que o servidor aceita (minutos a leste). */
const MAX_OFFSET = 14 * 60

/** Quantas mensagens por pedido: o teto do servidor. */
export const MISSED_PAGE = 50

/**
 * O pedido das mensagens de um servidor depois de `since`. A busca filtra por dia ("depois do dia D"), então o fuso é
 * escolhido para a meia-noite cair bem no minuto de `since`: vem só o que falta, e não o dia inteiro.
 */
export function missedParams(since: string, offset = 0): URLSearchParams {
  const at = Date.parse(since)
  const minuteOfDay = Math.floor((at % DAY_MS) / 60_000)
  const tz = minuteOfDay <= MAX_OFFSET ? -minuteOfDay : DAY_MIN - minuteOfDay
  const dayBefore = new Date(at + tz * 60_000 - DAY_MS).toISOString().slice(0, 10)
  return new URLSearchParams({
    after: dayBefore,
    tz_offset: String(tz),
    sort: 'newest',
    topics: '1',
    limit: String(MISSED_PAGE),
    offset: String(offset)
  })
}

export interface MissedContext {
  since: string
  myId: string
  /** Contadas ao vivo enquanto a busca corria. */
  counted: ReadonlySet<string>
  /** Canais que a pessoa abriu desde que a conexão voltou: o que havia ali ela já viu. */
  opened: ReadonlySet<string>
  decide: (message: SearchResult) => UnreadHit
}

/**
 * O que soma nas não lidas, da busca (da mais nova para a mais velha). Quem escreveu num canal por outro aparelho leu
 * o que havia antes ali: dali para trás não conta.
 */
export function missedHits(results: SearchResult[], { since, myId, counted, opened, decide }: MissedContext): { channelId: string; hit: UnreadHit }[] {
  const wroteIn = new Set<string>()
  const from = Date.parse(since)
  const hits: { channelId: string; hit: UnreadHit }[] = []
  for (const message of results) {
    const channelId = message.channel_id
    if (!channelId || Date.parse(message.created_at) <= from) continue
    if (message.author_id === myId) wroteIn.add(channelId)
    if (wroteIn.has(channelId) || opened.has(channelId) || counted.has(message.id)) continue
    hits.push({ channelId, hit: decide(message) })
  }
  return hits
}
