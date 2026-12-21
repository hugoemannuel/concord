import { describe, expect, it } from 'vitest'
import type { MessageFavorite } from '../api/messageFavorites'
import type { Message } from '../../chat/api/messages'
import { favoriteDestination, favoriteOrigin, originLabel } from './favoriteTarget'

const msg = (over: Partial<Message>): Message =>
  ({ id: 'm1', author_id: 'u1', content: 'oi', created_at: '2026-11-09T12:00:00Z', ...over }) as Message

const channelFav: MessageFavorite = {
  message_id: 'm1',
  favorited_at: '2026-11-09T12:00:00Z',
  message: msg({ channel_id: 'c1' }),
  origin: { server_id: 's1', server_name: 'Salinha', channel_name: 'geral' }
}

const dmFav: MessageFavorite = {
  message_id: 'm2',
  favorited_at: '2026-11-09T12:00:00Z',
  message: msg({ id: 'm2', conversation_id: 'cv1' }),
  origin: {
    conversation_type: 'dm',
    dm_user: { id: 'u2', username: 'bia', display_name: 'Bia' }
  }
}

const groupFav: MessageFavorite = {
  message_id: 'm3',
  favorited_at: '2026-11-09T12:00:00Z',
  message: msg({ id: 'm3', conversation_id: 'cv2' }),
  origin: { conversation_type: 'group', conversation_name: '' }
}

describe('favoriteDestination', () => {
  it('canal abre o canal do servidor e pula na sala do canal', () => {
    expect(favoriteDestination(channelFav)).toEqual({
      path: '/servers/s1/channels/c1',
      room: 'channel:c1'
    })
  })

  it('mensagem de tópico (ou post) abre o tópico dentro do canal pai', () => {
    const inTopic = { ...channelFav, origin: { ...channelFav.origin, topic_parent_id: 'pai' } }
    expect(favoriteDestination(inTopic)).toEqual({
      path: '/servers/s1/channels/pai/topicos/c1',
      room: 'channel:c1'
    })
  })

  it('DM 1:1 abre pela outra pessoa', () => {
    expect(favoriteDestination(dmFav)).toEqual({ path: '/dm/u2', room: 'conversation:cv1' })
  })

  it('grupo abre pela conversa', () => {
    expect(favoriteDestination(groupFav)).toEqual({ path: '/dm/c/cv2', room: 'conversation:cv2' })
  })

  it('indisponível não abre', () => {
    expect(
      favoriteDestination({ message_id: 'm9', favorited_at: '', unavailable: true })
    ).toBeNull()
  })

  it('canal sem servidor na origem não abre', () => {
    expect(favoriteDestination({ ...channelFav, origin: {} })).toBeNull()
  })
})

describe('favoriteOrigin', () => {
  it('canal: nome do canal e do servidor', () => {
    expect(favoriteOrigin(channelFav)).toEqual({ kind: 'channel', title: 'geral', detail: 'Salinha' })
  })

  it('DM: nome de quem está do outro lado', () => {
    expect(favoriteOrigin(dmFav)).toEqual({ kind: 'dm', title: 'Bia' })
  })

  it('grupo sem nome vira "Grupo"', () => {
    expect(favoriteOrigin(groupFav)).toEqual({ kind: 'group', title: 'Grupo' })
  })
})

describe('favorita de DM com o apelido que dei', () => {
  it('a origem mostra o apelido; sem pessoa, o texto padrão', () => {
    const fav = {
      message: { conversation_id: 'c1' },
      origin: { conversation_type: 'dm', dm_user: { id: 'ana', username: 'ana', display_name: 'Ana' } }
    } as unknown as MessageFavorite
    expect(favoriteOrigin(fav, { ana: 'Prima' }).title).toBe('Prima')
    expect(favoriteOrigin(fav).title).toBe('Ana')
    expect(favoriteOrigin({ ...fav, origin: { conversation_type: 'dm' } } as MessageFavorite).title).toBe('Mensagem direta')
  })
})

it('a origem de lembrete e agendada usa o apelido de amigo na DM, e o nome do canal no servidor', () => {
  const user = { id: 'u1', username: 'caio', display_name: 'Caio' }
  expect(originLabel(false, { conversation_type: 'dm', dm_user: user }, { u1: 'Primo' }).title).toBe('Primo')
  expect(originLabel(true, { channel_name: 'geral', server_name: 'Salinha', dm_user: user }, { u1: 'Primo' })).toEqual({ kind: 'channel', title: 'geral', detail: 'Salinha' })
})
