import { describe, expect, it } from 'vitest'
import type { ApmSummary } from '../api/apmTypes'
import { collectionNote, oldDataNote, refreshEvery } from './collection'

const summary = (
  last: string | null,
  change: Partial<ApmSummary> = {},
  since: string | null = null
): ApmSummary =>
  ({
    from: '2026-12-27T06:00:00Z',
    to: '2026-12-27T12:00:00Z',
    zoomed: false,
    collection: { first_at: '2026-12-25T00:00:00Z', last_at: last, detailed_since: since },
    ...change
  }) as ApmSummary

describe('como anda a medição', () => {
  it('avisa quando o servidor parou de medir', () => {
    expect(collectionNote(summary('2026-12-27T11:58:00Z')).warn).toBe(false)
    expect(collectionNote(summary('2026-12-27T11:50:00Z'))).toMatchObject({ warn: true })
    expect(collectionNote(summary(null)).text).toBe('O servidor ainda não mediu nada')
    // Num trecho antigo, o fim do trecho não diz nada sobre agora.
    expect(collectionNote(summary('2026-12-27T11:50:00Z', { zoomed: true })).warn).toBe(false)
  })

  it('avisa quando o período pega a medição antiga', () => {
    const now = '2026-12-27T12:00:00Z'
    expect(oldDataNote(summary(now, {}, '2026-12-27T08:00:00Z'))).toContain(
      'falhas do servidor aparecem como recusas'
    )
    expect(oldDataNote(summary(now, {}, '2026-12-26T08:00:00Z'))).toBeNull()
    expect(oldDataNote(summary(now, {}, '2026-12-25T00:00:00Z'))).toBeNull()
    expect(oldDataNote(summary(now))).toBeNull()
  })

  it('atualiza sozinha, menos num trecho escolhido', () => {
    expect(refreshEvery('6h', null)).toBe(60_000)
    expect(refreshEvery('14d', null)).toBe(300_000)
    expect(refreshEvery('6h', { from: 'a', to: 'b' })).toBeNull()
  })
})
