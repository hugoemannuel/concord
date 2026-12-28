import type { SearchResult } from '../../search/api/search'
import { missedHits, missedParams, type MissedContext } from './missedMessages'

/** O começo do período que o servidor entende (backend/internal/message/search_dates.go): o dia seguinte a `after`, no fuso pedido. */
function serverSince(params: URLSearchParams): string {
  const start = Date.parse(`${params.get('after')}T00:00:00Z`) + 24 * 3600_000 - Number(params.get('tz_offset')) * 60_000
  return new Date(start).toISOString()
}

describe('missedParams', () => {
  it.each([
    ['2026-12-28T00:00:10Z', '2026-12-28T00:00:00.000Z'],
    ['2026-12-28T09:41:33.123456Z', '2026-12-28T09:41:00.000Z'],
    ['2026-12-28T14:00:00Z', '2026-12-28T14:00:00.000Z'],
    ['2026-12-31T23:59:59Z', '2026-12-31T23:59:00.000Z'],
    ['2027-01-01T14:01:00Z', '2027-01-01T14:01:00.000Z']
  ])('%s: o servidor começa no mesmo minuto (%s), com fuso válido', (since, expected) => {
    const params = missedParams(since)
    expect(serverSince(params)).toBe(expected)
    expect(Math.abs(Number(params.get('tz_offset')))).toBeLessThanOrEqual(840)
  })
})

describe('missedHits', () => {
  const msg = (id: string, channelId: string, minute: number, author = 'ana'): SearchResult =>
    ({ id, channel_id: channelId, author_id: author, content: 'oi', created_at: `2026-12-28T10:${String(minute).padStart(2, '0')}:00Z` }) as SearchResult
  const context = (over: Partial<MissedContext> = {}): MissedContext => ({
    since: '2026-12-28T10:05:00Z',
    myId: 'eu',
    counted: new Set(),
    opened: new Set(),
    decide: () => ({ unread: true, mention: false }),
    ...over
  })
  const channels = (results: SearchResult[], over?: Partial<MissedContext>) => missedHits(results, context(over)).map((h) => h.channelId)

  it('conta as que chegaram depois da última vista, e não as do mesmo minuto que já foram contadas', () => {
    expect(channels([msg('m3', 'c2', 9), msg('m2', 'c1', 6), msg('m1', 'c1', 5)])).toEqual(['c2', 'c1'])
  })

  it('não conta o que já veio ao vivo, o canal que a pessoa abriu nem a mensagem dela', () => {
    const results = [msg('m4', 'c3', 9), msg('m3', 'c2', 8), msg('m2', 'c1', 7), msg('m1', 'c4', 6, 'eu')]
    expect(channels(results, { counted: new Set(['m2']), opened: new Set(['c2']) })).toEqual(['c3'])
  })

  it('escrevi no canal pelo computador: o que havia antes ali eu já li', () => {
    expect(channels([msg('m3', 'c1', 9), msg('m2', 'c1', 8, 'eu'), msg('m1', 'c1', 7)])).toEqual(['c1'])
  })
})
