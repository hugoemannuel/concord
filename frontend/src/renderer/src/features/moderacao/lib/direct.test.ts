import { describe, expect, it } from 'vitest'
import type { DirectStatus } from '../api/direct'
import { blockedText, punishedText } from './direct'

const status = (over: Partial<DirectStatus> = {}): DirectStatus => ({
  moderator: false,
  suspended: false,
  punishment: null,
  blocked: '',
  ...over
})
const punishment = { reason: 'x', servers: [], ends_at: null }

describe('situação da conta', () => {
  it('ativa não tem frase; banida, com prazo e sem prazo têm', () => {
    expect(punishedText(status())).toBeNull()
    expect(punishedText(status({ suspended: true, punishment: { ...punishment, kind: 'banimento' } }))).toBe('Conta banida.')
    expect(
      punishedText(status({ suspended: true, punishment: { ...punishment, kind: 'suspensao', ends_at: '2026-12-30T12:00:00Z' } }))
    ).toContain('Conta suspensa até')
    // Suspensa pelo painel: não vem punição.
    expect(punishedText(status({ suspended: true }))).toBe('Conta suspensa até o time liberar.')
  })

  it('diz por que não dá para agir, mesmo com um código novo', () => {
    expect(blockedText(status())).toBeNull()
    expect(blockedText(status({ blocked: 'team_punishment' }))).toContain('punida pelo time')
    expect(blockedText(status({ blocked: 'novo' }))).toBe('Você não pode agir sobre esta conta.')
  })
})
