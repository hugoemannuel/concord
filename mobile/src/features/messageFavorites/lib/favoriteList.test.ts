import type { Message } from '../../chat/api/messages'
import type { MessageFavorite } from '../api/messageFavorites'
import { filterFavorites } from './favoriteList'

const fav = (id: string, message: Partial<Message>, origin: MessageFavorite['origin'] = {}): MessageFavorite => ({
  message_id: id,
  favorited_at: '',
  message: { id, author_id: 'u1', content: '', created_at: '', author: { id: 'u1', username: 'ana', display_name: 'Ana' }, ...message },
  origin
})

const items: MessageFavorite[] = [
  fav('1', { content: 'Reunião **amanhã**', channel_id: 'c1' }, { server_name: 'Salinha', channel_name: 'geral' }),
  fav('2', { content: 'foto da praia', conversation_id: 'd1' }, { conversation_type: 'dm' }),
  { message_id: '3', favorited_at: '', unavailable: true }
]
const ids = (query: string, nicknames = {}): string[] => filterFavorites(items, query, nicknames).map((f) => f.message_id)

describe('filterFavorites', () => {
  it('sem busca mostra tudo, até a indisponível (para dar para tirar)', () => {
    expect(ids('  ')).toEqual(['1', '2', '3'])
  })

  it('acha pelo texto, pelo lugar e por quem escreveu, sem acento nem maiúscula', () => {
    expect(ids('reuniao AMANHA')).toEqual(['1'])
    expect(ids('geral')).toEqual(['1'])
    expect(ids('ana')).toEqual(['1', '2'])
    expect(ids('ana praia')).toEqual(['2'])
    expect(ids('prima', { u1: 'Prima' })).toEqual(['2'])
    expect(ids('nada')).toEqual([])
  })
})
