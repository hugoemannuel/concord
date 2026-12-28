import { describe, expect, it } from 'vitest'
import type { RenderScreenRow } from '../api/apmTypes'
import { slowShare, sortedScreens } from './screenTable'

const row = (screen: string, change: Partial<RenderScreenRow>): RenderScreenRow =>
  ({
    screen,
    renders: 100,
    slow_renders: 0,
    typical_ms: 1,
    problem_ms: 1,
    memo_saved_pct: 0,
    ...change
  }) as RenderScreenRow

const rows = [
  row('Chat', { slow_renders: 5, renders: 10, memo_saved_pct: 9 }),
  row('Friends', { slow_renders: 20, typical_ms: 3, problem_ms: 8 })
]
const first = (sort: string): string => sortedScreens(rows, sort)[0].screen

describe('tabela de telas', () => {
  it('começa pela que mais engasga em proporção, não em quantidade', () => {
    expect(first('')).toBe('Chat')
    expect(slowShare({ renders: 0, slow_renders: 0 })).toBe(0)
  })

  it('ordena por qualquer coluna, com o nome que a pessoa lê', () => {
    expect(first('tela.asc')).toBe('Friends') // Amigos vem antes de Conversa
    expect(first('desenhos.desc')).toBe('Friends')
    expect(first('p50.desc')).toBe('Friends')
    expect(first('p95.desc')).toBe('Friends')
    expect(first('memo.desc')).toBe('Chat')
  })
})
