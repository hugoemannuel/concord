import { describe, expect, it } from 'vitest'
import {
  pageFailed,
  pageLoaded,
  patchHeld,
  removeHeld,
  startMore,
  startSearch,
  updateHeld,
  visibleList,
  type Held
} from './paging'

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

describe('página sem nada novo', () => {
  it('a página que só repete quem já está na lista encerra o "Carregar mais"', () => {
    const first = pageLoaded(startSearch<Row>(''), '', 1, rows('a', 'b'), true)
    const repeated = pageLoaded(startMore(first), '', 2, rows('a', 'b'), true)
    expect(repeated).toMatchObject({ items: rows('a', 'b'), hasMore: false, status: 'ready' })
    const empty = pageLoaded(startMore(first), '', 2, [], true)
    expect(empty.hasMore).toBe(false)
  })
  it('a 1ª página vazia é só uma lista vazia', () => {
    expect(pageLoaded(startSearch<Row>('x'), 'x', 1, [], false)).toMatchObject({
      items: [],
      status: 'ready'
    })
  })
})

describe('proteções contra corrida', () => {
  const held = (key: string, term: string, ...ids: string[]): Held<Row> => ({
    key,
    list: pageLoaded(startSearch<Row>(term), term, 1, rows(...ids), true)
  })

  it('a lista guardada só aparece se é da busca atual; senão, a nova carregando', () => {
    const h = held('0:ana', 'ana', 'a')
    expect(visibleList(h, '0:ana', 'ana')).toBe(h.list)
    expect(visibleList(h, '0:bia', 'bia')).toEqual(startSearch('bia'))
    expect(visibleList(h, '1:ana', 'ana')).toEqual(startSearch('ana'))
    expect(visibleList(null, '0:', '')).toEqual(startSearch(''))
  })
  it('resposta velha (de outra busca ou filtro) não mexe na lista', () => {
    const h = held('0:bia', 'bia', 'b')
    const next = updateHeld(h, '0:ana', (l) => pageLoaded(l, 'ana', 2, rows('x'), false))
    expect(next).toBe(h)
    expect(updateHeld(null, '0:ana', (l) => l)).toBeNull()
  })
  it('troca de filtro no meio do "Carregar mais": a página antiga some com a busca antiga', () => {
    // O "Carregar mais" saiu na busca 0:ana; a busca virou 0:bia antes de a página voltar.
    const old = held('0:ana', 'ana', 'a')
    const afterMore = updateHeld(old, '0:ana', (l) =>
      pageLoaded(startMore(l), 'ana', 2, rows('c'), false)
    )
    expect(visibleList(afterMore, '0:bia', 'bia')).toEqual(startSearch('bia'))
  })
  it('patchHeld corrige uma linha sem recarregar a busca', () => {
    const h = held('0:', '', 'a', 'b')
    const next = patchHeld(h, (r) => (r.id === 'b' ? { id: 'b2' } : r))
    expect(next?.list.items).toEqual(rows('a', 'b2'))
    expect(next?.key).toBe('0:')
    expect(patchHeld(null, (r: Row) => r)).toBeNull()
  })
  it('removeHeld tira uma linha apagada sem recarregar a busca', () => {
    const h = held('0:', '', 'a', 'b')
    const next = removeHeld(h, 'a')
    expect(next?.list.items).toEqual(rows('b'))
    expect(next?.key).toBe('0:')
    expect(removeHeld(null, 'a')).toBeNull()
  })
})
