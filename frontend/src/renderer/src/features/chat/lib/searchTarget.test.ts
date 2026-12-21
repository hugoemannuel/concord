import { describe, expect, it } from 'vitest'
import type { SearchResult } from '../api/search'
import { searchTarget } from './searchTarget'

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
