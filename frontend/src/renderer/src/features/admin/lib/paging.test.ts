import { describe, expect, it } from 'vitest'
import { pageFailed, pageLoaded, startMore, startSearch } from './paging'

type Row = { id: string }
const rows = (...ids: string[]): Row[] => ids.map((id) => ({ id }))

describe('lista paginada', () => {
  it('a busca nova começa vazia e carregando; a 1ª página substitui', () => {
    const s = startSearch<Row>('ana')
    expect(s).toEqual({ term: 'ana', page: 1, items: [], hasMore: false, status: 'loading' })
    expect(pageLoaded(s, 'ana', 1, rows('a', 'b'), true)).toEqual({
      term: 'ana',
      page: 1,
      items: rows('a', 'b'),
      hasMore: true,
      status: 'ready'
    })
  })
  it('"carregar mais" soma a página sem repetir quem já está na lista', () => {
    const first = pageLoaded(startSearch<Row>(''), '', 1, rows('a', 'b'), true)
    const more = startMore(first)
    expect(more.status).toBe('more')
    const next = pageLoaded(more, '', 2, rows('b', 'c'), false)
    expect(next.items).toEqual(rows('a', 'b', 'c'))
    expect(next).toMatchObject({ page: 2, hasMore: false, status: 'ready' })
  })
  it('resposta de uma busca antiga é ignorada', () => {
    const s = startSearch<Row>('bruno')
    expect(pageLoaded(s, 'ana', 1, rows('a'), false)).toBe(s)
    expect(pageFailed(s, 'ana', 1)).toBe(s)
  })
  it('falha na 1ª página é erro; no "carregar mais", a lista fica', () => {
    expect(pageFailed(startSearch<Row>('x'), 'x', 1).status).toBe('error')
    const first = pageLoaded(startSearch<Row>(''), '', 1, rows('a'), true)
    expect(pageFailed(startMore(first), '', 2)).toEqual({ ...first, status: 'more-error' })
  })
  it('só pede mais quando há mais e nada está carregando', () => {
    const loading = startSearch<Row>('')
    expect(startMore(loading)).toBe(loading)
    const done = pageLoaded(loading, '', 1, rows('a'), false)
    expect(startMore(done)).toBe(done)
  })
})
