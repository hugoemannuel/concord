import { describe, expect, it } from 'vitest'
import { channelPath, parseTopicPath, topicPath, topicPlace } from './topicRoute'

describe('rota do tópico', () => {
  it('monta e lê de volta', () => {
    const path = topicPath({ server_id: 's1', parent_id: 'c1', id: 't1' })
    expect(path).toBe('/servers/s1/channels/c1/topicos/t1')
    expect(parseTopicPath(path)).toEqual({ serverId: 's1', channelId: 'c1', topicId: 't1' })
  })

  it('tela cheia vai na query', () => {
    expect(topicPath({ server_id: 's1', parent_id: 'c1', id: 't1' }, true)).toBe(
      '/servers/s1/channels/c1/topicos/t1?tela=cheia'
    )
  })

  it('canal comum não é rota de tópico', () => {
    expect(parseTopicPath(channelPath('s1', 'c1'))).toBeNull()
    expect(parseTopicPath('/friends')).toBeNull()
  })
})

describe('topicPlace', () => {
  const at = { topicId: 't1', full: false, wide: true, searchOpen: false }
  it.each([
    ['sem tópico', { topicId: undefined }, 'none'],
    ['ao lado do canal', {}, 'panel'],
    ['tela cheia pedida', { full: true }, 'full'],
    ['tela estreita', { wide: false }, 'full'],
    ['com a busca aberta, que toma a coluna da direita', { searchOpen: true }, 'full']
  ])('%s', (_, extra, want) => {
    expect(topicPlace({ ...at, ...extra })).toBe(want)
  })
})
