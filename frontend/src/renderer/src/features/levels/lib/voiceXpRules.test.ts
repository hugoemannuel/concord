import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { XP_PER_MINUTE } from './levels'
import {
  GROUP_BONUSES,
  groupBonusPeople,
  multiplierPercent,
  nextGroupBonus,
  SILENCE_LIMIT_MINUTES,
  xpToNextLevel
} from './voiceXpRules'

// O texto que explica o XP sai destes números: se a regra mudar só no Go, quebra aqui.
const go = (file: string): string =>
  readFileSync(new URL(`../../../../../../../backend/internal/${file}`, import.meta.url), 'utf8')

describe('regras do XP de voz iguais às do backend', () => {
  it('XP por minuto (level/curve.go)', () => {
    expect(go('level/curve.go')).toMatch(new RegExp(`const XPPerMinute = ${XP_PER_MINUTE}\\b`))
  })

  it('bônus por pessoas ganhando XP (level/boost.go)', () => {
    const steps = Array.from(
      go('level/boost.go').matchAll(/case eligible >= (\d+):\s*return (\d+)/g),
      (m) => ({ people: Number(m[1]), percent: Number(m[2]) })
    )
    expect(steps).toHaveLength(7)
    expect([...GROUP_BONUSES].reverse()).toEqual(steps)
  })

  it('tempo sem falar que para o XP (call/afk.go)', () => {
    expect(go('call/afk.go')).toMatch(
      new RegExp(`AFKAfter = ${SILENCE_LIMIT_MINUTES} \\* time\\.Minute`)
    )
  })

  it('custo de cada nível (level/curve.go)', () => {
    const [, a, b, c] = /return (\d+)\*l\*l \+ (\d+)\*l \+ (\d+)/.exec(go('level/curve.go')) ?? []
    for (const level of [1, 12, 50]) {
      expect(xpToNextLevel(level)).toBe(Number(a) * level ** 2 + Number(b) * level + Number(c))
    }
    expect(xpToNextLevel(12)).toBe(1420)
  })

  it('só conta como ouvinte quem não é bot e confirmou o e-mail (badge/real_accounts.go)', () => {
    expect(go('badge/real_accounts.go')).toContain(
      '"(NOT %[1]s.is_bot AND %[1]s.email_verified_at IS NOT NULL)"'
    )
    expect(go('level/real_listeners.go')).toContain('id != userID && real[id]')
  })

  it('evento e bônus pessoal somam entre si e multiplicam o da call (level/event_multiplier.go)', () => {
    expect(go('level/event_multiplier.go')).toContain('return percent * event / 100')
    expect(go('level/service.go')).toContain('event+bonus[a.UserID]')
    expect(multiplierPercent({ group: 200, event: 300, personal: 100 })).toBe(800)
    expect(multiplierPercent({ group: 125 })).toBe(125)
    expect(multiplierPercent({})).toBe(100)
  })
})

describe('faixas do bônus de pessoas', () => {
  it('o texto de cada faixa vai até a próxima', () => {
    expect(GROUP_BONUSES.map((_, i) => groupBonusPeople(i))).toEqual([
      '3 ou 4 pessoas',
      '5 ou 6 pessoas',
      '7 a 9 pessoas',
      '10 a 12 pessoas',
      '13 a 15 pessoas',
      '16 a 19 pessoas',
      '20 ou mais pessoas'
    ])
  })

  it('a próxima faixa, ou nenhuma no máximo', () => {
    expect(nextGroupBonus(100)).toEqual({ people: 3, percent: 125 })
    expect(nextGroupBonus(150)).toEqual({ people: 7, percent: 175 })
    expect(nextGroupBonus(400)).toBeNull()
  })
})
