import { describe, expect, it, vi } from 'vitest'
import type { SearchResult } from '../api/search'
import { openSearchResult, searchTarget } from './searchTarget'

const result = (extra: Partial<SearchResult>): SearchResult => ({ id: 'm1', ...extra }) as SearchResult

describe('searchTarget', () => {
  const server = { kind: 'server' as const, id: 's1' }

  it('canal do servidor', () => {
    expect(searchTarget(server, result({ channel_id: 'c1' }))).toEqual({
      path: '/servers/s1/channels/c1',
      room: 'channel:c1'
    })
  })

  it('mensagem de tópico abre o tópico, no canal pai', () => {
    expect(searchTarget(server, result({ channel_id: 't1', topic_parent_id: 'c1' }))).toEqual({
      path: '/servers/s1/channels/c1/topicos/t1',
      room: 'channel:t1'
    })
  })

  it('DM: já está aberta, só pula', () => {
    expect(searchTarget({ kind: 'conversation', id: 'd1' }, result({ conversation_id: 'd1' }))).toEqual({
      room: 'conversation:d1'
    })
  })

  it('resultado sem sala: nada', () => {
    expect(searchTarget(server, result({}))).toBeNull()
  })
})

describe('openSearchResult', () => {
  const scope = { kind: 'server' as const, id: 's1' }
  const deps = (pathname: string): Parameters<typeof openSearchResult>[2] => ({
    pathname, navigate: vi.fn(), requestJump: vi.fn(), close: vi.fn()
  })

  it('outra sala: navega, pede o pulo e fecha', () => {
    const on = deps('/servers/s1/channels/c2')
    openSearchResult(scope, result({ channel_id: 'c1' }), on)
    expect(on.navigate).toHaveBeenCalledWith('/servers/s1/channels/c1')
    expect(on.requestJump).toHaveBeenCalledWith('channel:c1', 'm1')
    expect(on.close).toHaveBeenCalled()
  })

  it('já está nela: só pula; resultado sem sala não faz nada', () => {
    const on = deps('/servers/s1/channels/c1')
    openSearchResult(scope, result({ channel_id: 'c1' }), on)
    expect(on.navigate).not.toHaveBeenCalled()
    openSearchResult(scope, result({}), on)
    expect(on.requestJump).toHaveBeenCalledTimes(1)
  })
})
