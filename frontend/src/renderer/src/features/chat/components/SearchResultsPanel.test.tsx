import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../servers/hooks/useServerNames', () => ({ useServerNicknames: () => ({ ana: 'Aninha' }) }))
vi.mock('./SearchResultItem', () => ({
  default: ({ result, nickname }: { result: { id: string }; nickname?: string }) => (
    <button data-resultado={result.id}>{nickname}</button>
  )
}))
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())

import type { SearchPage, SearchResult } from '../api/search'
import { useSearchStore } from '../store/searchStore'
import SearchResultsPanel from './SearchResultsPanel'

const scope = { kind: 'server' as const, id: 's1' }
const page = (extra: Partial<SearchPage> = {}): SearchPage => ({
  results: [{ id: 'm1', author_id: 'ana' } as SearchResult],
  total: 60,
  total_capped: false,
  offset: 25,
  limit: 25,
  ...extra
})
const render = (state: Partial<ReturnType<typeof useSearchStore.getState>>): string => {
  useSearchStore.setState(state)
  return renderToStaticMarkup(
    <MemoryRouter>
      <SearchResultsPanel scope={scope} />
    </MemoryRouter>
  )
}

beforeEach(() => {
  useSearchStore.setState({ scope, raw: 'oi', sort: 'newest', offset: 25, page: null, loading: false, error: null })
})

describe('SearchResultsPanel', () => {
  it('resultados com o apelido do servidor e a página atual', () => {
    const html = render({ page: page() })
    expect(html).toContain('data-resultado="m1"')
    expect(html).toContain('Aninha')
    expect(html).toContain('Página 2 de 3')
  })

  it('buscando, nada encontrado e erro', () => {
    expect(render({ loading: true })).toContain('Buscando mensagens…')
    expect(render({ loading: false, page: page({ results: [], total: 0 }) })).toContain('Nenhum resultado')
    expect(render({ page: null, error: 'Sem conexão com o servidor.' })).toContain('role="alert"')
  })

  it('busca de outro lugar: nada', () => {
    expect(render({ scope: { kind: 'server', id: 's2' } })).toBe('')
  })
})
