import { describe, expect, it } from 'vitest'
import { matches, nextSort, parseSort, sortParam, sortRows } from './tableSort'

const KEYS = ['nome', 'tempo'] as const
const DEFAULT = { key: 'tempo', dir: 'desc' } as const

describe('ordem das tabelas', () => {
  it('lê e escreve na URL, com queda no padrão', () => {
    expect(parseSort('nome.asc', KEYS, DEFAULT)).toEqual({ key: 'nome', dir: 'asc' })
    expect(parseSort('nome', KEYS, DEFAULT)).toEqual({ key: 'nome', dir: 'desc' })
    expect(parseSort('senha.asc', KEYS, DEFAULT)).toBe(DEFAULT)
    expect(sortParam({ key: 'nome', dir: 'asc' })).toBe('nome.asc')
  })

  it('clicar de novo inverte; coluna nova começa pelo que interessa', () => {
    expect(nextSort(DEFAULT, 'tempo', false).dir).toBe('asc')
    expect(nextSort({ key: 'nome', dir: 'asc' }, 'tempo', false).dir).toBe('desc')
    expect(nextSort(DEFAULT, 'nome', true).dir).toBe('asc')
  })

  it('ordena número e texto, e quem não tem valor vai para o fim', () => {
    const rows = [{ v: 1 }, { v: null }, { v: 3 }]
    expect(sortRows(rows, (r) => r.v, 'desc').map((r) => r.v)).toEqual([3, 1, null])
    expect(sortRows(rows, (r) => r.v, 'asc').map((r) => r.v)).toEqual([1, 3, null])
    expect(sortRows(['b', 'á', 'c'], (r) => r, 'asc')).toEqual(['á', 'b', 'c'])
  })

  it('busca sem acento nem maiúscula', () => {
    expect(matches('ligacao', 'x', 'Ligação em grupo')).toBe(true)
    expect(matches('  ', 'qualquer')).toBe(true)
    expect(matches('zzz', 'a', 'b')).toBe(false)
  })
})
