import { ApiError } from '../../../shared/api/client'
import { failureText, isRepliable, parseReplyResponse, REPLY_TEXTS, replyTarget } from './quickReply'

describe('replyTarget', () => {
  it('menção num tópico: responde no tópico, não no canal pai', () => {
    expect(replyTarget({ type: 'mention', channel_id: 't1', parent_id: 'c1', message_id: 'm1' })).toEqual({ kind: 'channel', id: 't1', replyToId: 'm1' })
  })

  it('DM e grupo respondem na conversa', () => {
    expect(replyTarget({ type: 'dm', conversation_id: 'c1', conversation_type: 'dm' })).toEqual({ kind: 'conversation', id: 'c1' })
    expect(replyTarget({ type: 'dm', conversation_id: 'g1', conversation_type: 'group' })).toEqual({ kind: 'conversation', id: 'g1' })
  })

  it('menção responde no canal citando a mensagem que mencionou', () => {
    expect(replyTarget({ type: 'mention', channel_id: 'ch1', message_id: 'm9' })).toEqual({ kind: 'channel', id: 'ch1', replyToId: 'm9' })
    expect(replyTarget({ type: 'mention', channel_id: 'ch1' })).toEqual({ kind: 'channel', id: 'ch1' })
  })

  it('o que não tem para onde responder fica sem o botão', () => {
    expect(replyTarget({ type: 'friend_request', username: 'ana' })).toBeNull()
    expect(replyTarget({ type: 'call_invite', conversation_id: 'c1' })).toBeNull()
    expect(replyTarget({ type: 'dm' })).toBeNull()
    expect(replyTarget({ type: 'mention' })).toBeNull()
    expect(replyTarget(undefined)).toBeNull()
    expect(isRepliable({ type: 'dm', conversation_id: 'c1' })).toBe(true)
    expect(isRepliable({ type: 'friend_request' })).toBe(false)
  })
})

describe('failureText', () => {
  it('modo lento, sem permissão e o resto', () => {
    expect(failureText(new ApiError(429, 'x', 'slowmode'))).toBe('Modo lento: espere um pouco para mandar outra mensagem.')
    expect(failureText(new ApiError(403, 'x'))).toBe('Você não pode mandar mensagens aqui.')
    expect(failureText(new ApiError(500, 'x'))).toBe('Toque para abrir a conversa e tentar de novo.')
    expect(failureText(new ApiError(429, 'x'))).toBe(REPLY_TEXTS.failureBody)
    expect(failureText(new Error('rede'))).toBe(REPLY_TEXTS.failureBody)
  })
})

describe('parseReplyResponse', () => {
  const response = (overrides: Record<string, unknown> = {}, data: unknown = { type: 'dm', conversation_id: 'c1' }) => ({
    actionIdentifier: 'reply',
    userText: 'oi',
    notification: { request: { identifier: 'n1', content: { data } } },
    ...overrides
  })
  const expected = { identifier: 'n1', text: 'oi', data: { type: 'dm', conversation_id: 'c1' } }

  it('aceita a resposta direta e embrulhada (o bundle da tarefa em segundo plano)', () => {
    expect(parseReplyResponse(response())).toEqual(expected)
    expect(parseReplyResponse({ data: response() })).toEqual(expected)
    expect(parseReplyResponse({ response: response() })).toEqual(expected)
  })

  it('content.data em string JSON também vale; JSON inválido vira vazio', () => {
    expect(parseReplyResponse(response({}, JSON.stringify({ type: 'dm', conversation_id: 'c1' })))).toEqual(expected)
    expect(parseReplyResponse(response({}, '{quebrado'))).toEqual({ ...expected, data: {} })
  })

  it('o que não é a ação de responder não é resposta', () => {
    expect(parseReplyResponse(response({ actionIdentifier: 'expo.modules.notifications.actions.DEFAULT' }))).toBeNull()
    expect(parseReplyResponse({ data: { title: 'x' } })).toBeNull()
    expect(parseReplyResponse(response({ notification: { request: { content: {} } } }))).toBeNull()
    expect(parseReplyResponse(null)).toBeNull()
  })

  it('forma real do bundle nativo da tarefa: a rota vem em content.dataString (bug: a tarefa não achava o destino)', () => {
    const real = {
      data: {
        actionIdentifier: 'reply',
        userText: 'oi',
        notification: { request: { identifier: 'n1', content: { title: 'Ana', body: 'oi', dataString: JSON.stringify({ type: 'dm', conversation_id: 'c1' }) } } }
      }
    }
    expect(parseReplyResponse(real)).toEqual(expected)
  })

  it('sem texto vira texto vazio', () => {
    expect(parseReplyResponse(response({ userText: undefined }))).toEqual({ ...expected, text: '' })
  })
})
