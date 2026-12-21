import { describe, expect, it } from 'vitest'
import type { InviteLink } from '../api/inviteLinks'
import { DEFAULT_INVITE_OPTIONS, EXPIRY_OPTIONS, expiryLabel, mergeCreated, stillActive, USES_OPTIONS, usesLabel } from './inviteOptions'

const NOW = Date.UTC(2026, 11, 21, 12)
const at = (ms: number): string => new Date(NOW + ms).toISOString()
const MIN = 60_000

describe('expiryLabel', () => {
  it.each([
    [null, 'Não vence'],
    [at(-1), 'Venceu'],
    [at(5_000), 'Vence em 1 min'],
    [at(29 * MIN), 'Vence em 29 min'],
    [at(60 * MIN), 'Vence em 1 h'],
    [at(23 * 60 * MIN), 'Vence em 23 h'],
    [at(24 * 60 * MIN), 'Vence em 1 dia'],
    [at(7 * 24 * 60 * MIN), 'Vence em 7 dias']
  ])('%s: %s', (expires, want) => {
    expect(expiryLabel(expires, NOW)).toBe(want)
  })
})

describe('usesLabel', () => {
  it('com e sem limite', () => {
    expect(usesLabel({ uses: 0, max_uses: 1 })).toBe('0 de 1 uso')
    expect(usesLabel({ uses: 3, max_uses: 10 })).toBe('3 de 10 usos')
    expect(usesLabel({ uses: 0, max_uses: 0 })).toBe('Nenhum uso')
    expect(usesLabel({ uses: 1, max_uses: 0 })).toBe('1 uso')
    expect(usesLabel({ uses: 2, max_uses: 0 })).toBe('2 usos')
  })
})

it('stillActive tira o que venceu com a lista aberta', () => {
  const links = [{ id: 'a', expires_at: null }, { id: 'b', expires_at: at(-1) }, { id: 'c', expires_at: at(1) }] as InviteLink[]
  expect(stillActive(links, NOW).map((l) => l.id)).toEqual(['a', 'c'])
})

it('mergeCreated não perde o link criado antes de a lista chegar', () => {
  const [a, b] = [{ id: 'a' }, { id: 'b' }] as InviteLink[]
  expect(mergeCreated([a], [b])).toEqual([b, a])
  expect(mergeCreated([a, b], [b])).toEqual([a, b])
  expect(mergeCreated([a], null)).toEqual([a])
})

it('o padrão está entre as opções', () => {
  expect(EXPIRY_OPTIONS.some((o) => o.value === DEFAULT_INVITE_OPTIONS.expires_in)).toBe(true)
  expect(USES_OPTIONS.some((o) => o.value === DEFAULT_INVITE_OPTIONS.max_uses)).toBe(true)
})
