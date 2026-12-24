import { ApiError } from '../../../shared/api/client'
import type { ConversationSummary } from '../api/conversations'
import type { Message } from '../api/messages'
import { adultDestinations, canForward, filterDestinations, forwardDestinations, forwardErrorMessage } from './forwardDestinations'

const msg = (over: Partial<Message> = {}): Message => ({ id: 'm1', author_id: 'a', content: 'oi', created_at: '', ...over })
const person = (id: string, display_name: string) => ({ id, username: `${id}_user`, display_name })
const conv = (over: Partial<ConversationSummary>): ConversationSummary => ({ id: 'd1', type: 'dm', name: '', members: [], unread_count: 0, created_at: '', updated_at: '', ...over })
const servers = [{ id: 's1', name: 'Salinha', channels: [{ id: 'c1', name: 'geral' }, { id: 'c2', name: 'adulto', age_restricted: true }] }]

describe('canForward', () => {
  it('texto, anexo, GIF e figurinha podem', () => {
    expect(canForward(msg())).toBe(true)
    expect(canForward(msg({ content: '', gif_url: 'https://media.giphy.com/media/x/giphy.gif' }))).toBe(true)
    expect(canForward(msg({ content: ' ', sticker_id: 's' }))).toBe(true)
  })

  it('sistema, enquete, convite de call, visualização única e vazia não', () => {
    expect(canForward(msg({ system_kind: 'birthday' }))).toBe(false)
    expect(canForward(msg({ poll: {} as Message['poll'] }))).toBe(false)
    expect(canForward(msg({ call_invite: {} as Message['call_invite'] }))).toBe(false)
    expect(canForward(msg({ view_once: {} as Message['view_once'] }))).toBe(false)
    expect(canForward(msg({ content: '  ' }))).toBe(false)
  })
})

describe('destinos', () => {
  const conversations = [
    conv({ id: 'd1', other_user: person('bia', 'Beatriz') }),
    conv({ id: 'g1', type: 'group', name: 'Turma' }),
    conv({ id: 'bot', other_user: person('53414c49-4e48-4100-8000-000000000002', 'Salinha') })
  ]

  it('conversas primeiro (sem a DM do bot da Salinha), depois os canais', () => {
    const list = forwardDestinations(servers, conversations, 'eu')
    expect(list.map((d) => [d.label, d.hint])).toEqual([['Beatriz', 'bia_user'], ['Turma', 'Grupo'], ['#geral', 'Salinha'], ['#adulto', 'Salinha']])
    expect(list[0].target).toEqual({ conversation_id: 'd1' })
    expect(list[2].target).toEqual({ channel_id: 'c1' })
  })

  it('de canal 18+ só para outro canal 18+', () => {
    expect(adultDestinations(servers).map((d) => d.label)).toEqual(['#adulto'])
  })

  it('busca sem acento nem caixa, pelo apelido e pelo nome de verdade', () => {
    const list = forwardDestinations(servers, conversations, 'eu', { bia: 'Mãe' })
    expect(filterDestinations(list, 'mae').map((d) => d.key)).toEqual(['conversation:d1'])
    expect(filterDestinations(list, 'BEATRIZ').map((d) => d.key)).toEqual(['conversation:d1'])
    expect(filterDestinations(list, ' ')).toHaveLength(4)
  })
})

describe('forwardErrorMessage', () => {
  it('diz o motivo pelo código, pelo status ou o genérico', () => {
    expect(forwardErrorMessage(new ApiError(403, 'x', 'blocked'))).toBe('Você não pode enviar mensagens para essa pessoa.')
    expect(forwardErrorMessage(new ApiError(404, 'x'))).toBe('A mensagem ou o destino não existe mais.')
    expect(forwardErrorMessage(new ApiError(429, 'x', 'slowmode', { retry_after: 12 }))).toBe('Modo lento: aguarde 12 s para mandar outra mensagem.')
    expect(forwardErrorMessage(new Error('rede'))).toBe('Não foi possível encaminhar a mensagem.')
  })
})
