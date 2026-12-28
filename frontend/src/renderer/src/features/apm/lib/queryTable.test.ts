import { describe, expect, it } from 'vitest'
import type { QueryRow } from '../api/apmTypes'
import { visibleQueries } from './queryTable'

const row = (id: string, change: Partial<QueryRow>): QueryRow =>
  ({
    id,
    name: id,
    sql: '',
    routes: [],
    route_count: 0,
    calls: 0,
    total_ms: 0,
    avg_ms: 0,
    max_ms: 0,
    ...change
  }) as QueryRow

const rows = [
  row('a', { total_ms: 1, calls: 9, max_ms: 3, routes: ['GET /amigos'], route_count: 1 }),
  row('b', {
    total_ms: 5,
    calls: 2,
    avg_ms: 9,
    max_ms: 1,
    sql: 'SELECT id FROM messages',
    route_count: 4
  })
]
const ids = (search: string, sort: string): string[] =>
  visibleQueries(rows, search, sort).map((r) => r.id)

describe('tabela de consultas', () => {
  it('começa pela que mais gastou tempo e ordena por qualquer coluna', () => {
    expect(ids('', '')).toEqual(['b', 'a'])
    expect(
      ['consulta.asc', 'tempo.asc', 'vezes.desc', 'media.asc', 'pior.desc', 'rotas.asc'].map(
        (s) => ids('', s)[0]
      )
    ).toEqual(['a', 'a', 'a', 'a', 'a', 'a'])
  })

  it('busca no texto da consulta e nas rotas que a usam', () => {
    expect(ids('MESSAGES', '')).toEqual(['b'])
    expect(ids('amigos', '')).toEqual(['a'])
  })
})
