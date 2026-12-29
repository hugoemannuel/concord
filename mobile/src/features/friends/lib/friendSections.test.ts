import type { Friend, PendingRequest } from '../api/friends'
import { friendSections, type FriendLists } from './friendSections'

const person = (id: string, name: string): Friend => ({ id, username: id, display_name: name })
const request = (id: string, name: string, direction: 'incoming' | 'outgoing'): PendingRequest => ({ user_id: id, username: id, display_name: name, direction, created_at: '' })
const lists: FriendLists = {
  friends: [person('beto', 'Beto'), person('ana', 'Ana')],
  pending: [request('duda', 'Duda', 'outgoing'), request('caio', 'Caio', 'incoming')],
  blocked: [person('edu', 'Edu')],
  onlineIds: ['beto'],
  nicknames: {}
}
const shape = (...args: Parameters<typeof friendSections>) => friendSections(...args).map((s) => [s.title, s.data.map((i) => `${i.kind}:${i.person.display_name}`)])

describe('friendSections', () => {
  it('cada aba com as suas pessoas em ordem alfabética', () => {
    expect(shape('all', lists)).toEqual([['Todos os amigos', ['friend:Ana', 'friend:Beto']]])
    expect(shape('online', lists)).toEqual([['Online', ['friend:Beto']]])
    expect(shape('blocked', lists)).toEqual([['Bloqueados', ['blocked:Edu']]])
    expect(shape('pending', lists)).toEqual([
      ['Recebidos', ['incoming:Caio']],
      ['Enviados', ['outgoing:Duda']]
    ])
  })

  it('a busca vale em todas; seção sem ninguém não aparece', () => {
    expect(shape('all', lists, 'an')).toEqual([['Todos os amigos', ['friend:Ana']]])
    expect(shape('pending', lists, 'duda')).toEqual([['Enviados', ['outgoing:Duda']]])
    expect(shape('blocked', lists, 'zzz')).toEqual([])
  })

  it('com apelido: mostra e ordena por ele, e acha pelo nome de verdade', () => {
    const named = { ...lists, nicknames: { ana: 'Zica' } }
    expect(shape('all', named)).toEqual([['Todos os amigos', ['friend:Beto', 'friend:Zica']]])
    expect(shape('all', named, 'ana')).toEqual([['Todos os amigos', ['friend:Zica']]])
  })
})
