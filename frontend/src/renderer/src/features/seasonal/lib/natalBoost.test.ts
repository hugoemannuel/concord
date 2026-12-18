import { describe, expect, it } from 'vitest'
import { isChristmasDay, natalBoostPercent } from './natalBoost'

const at = (iso: string): number => Date.parse(iso)
const status = (earned: boolean): { boost: { percent: number; earned: boolean } } => ({ boost: { percent: 100, earned } })

describe('bônus de XP do badge de Natal', () => {
  it('o dia de Natal é o 25/12 no horário de Brasília', () => {
    expect(isChristmasDay(at('2026-12-25T03:00:00Z'))).toBe(true)
    expect(isChristmasDay(at('2026-12-26T02:59:59Z'))).toBe(true)
    expect(isChristmasDay(at('2026-12-25T02:59:59Z'))).toBe(false)
    expect(isChristmasDay(at('2026-12-26T03:00:00Z'))).toBe(false)
  })

  it('só soma para quem tem o último nível, e só no dia de Natal', () => {
    const natal = at('2026-12-25T15:00:00Z')
    expect(natalBoostPercent(status(true), natal)).toBe(100)
    expect(natalBoostPercent(status(false), natal)).toBe(0)
    expect(natalBoostPercent(status(true), at('2026-12-24T15:00:00Z'))).toBe(0)
    expect(natalBoostPercent(null, natal)).toBe(0)
  })
})
